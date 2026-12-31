package rs.menzza.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.charset.Charset
import java.time.LocalDate

class StudentCardParserTest {

    private val win1250 = Charset.forName("windows-1250")

    private fun hex(s: String): ByteArray {
        val clean = s.replace(" ", "")
        return ByteArray(clean.length / 2) { i ->
            clean.substring(i * 2, i * 2 + 2).toInt(16).toByte()
        }
    }

    private fun pad(hexStr: String, totalBytes: Int): ByteArray {
        val raw = hex(hexStr)
        return raw.copyOf(totalBytes)
    }

    private fun nameFile(
        first: String,
        last: String,
        jmbg: String = "0000000000000",
        charset: Charset = Charsets.UTF_8,
    ): ByteArray {
        val out = ByteArray(256)
        var pos = 0
        for (part in listOf(first, last, jmbg)) {
            val bytes = part.toByteArray(charset)
            out[pos++] = bytes.size.toByte()
            bytes.copyInto(out, pos)
            pos += bytes.size
        }
        return out
    }

    private fun sampleBelgradeScan(
        f2Hex: String = "1A0A 050803 19161B 020401",
        f4Hex: String = "010A1A 000100",
        f8Hex: String = "0001C2000000", // 450 RSD
    ): RawCardScan = RawCardScan(
        files = mapOf(
            0x00 to nameFile("MARKO", "PETROVIĆ"),
            0x01 to hex("01 01 1F 09 1A 01 313233343536373839"),
            0x02 to hex(f2Hex),
            0x04 to hex(f4Hex),
            0x06 to pad("160A18 160A18 00 1F0A1A", 24),
            0x07 to pad("06 03 06 3230392F3232", 22),
            0x08 to hex(f8Hex),
        ),
    )

    @Test
    fun parsesBelgradeCardAccuratelyAndHidesJmbg() {
        val parsed = StudentCardParser.parse(sampleBelgradeScan(), today = LocalDate.of(2026, 10, 15))

        assertEquals(1, parsed.cityCode)
        assertEquals("Beograd", parsed.cityName)
        assertEquals(MealCounts(5, 8, 3), parsed.meals)
        assertEquals(MealCounts(25, 22, 27), parsed.mealsLeftToBuy)
        assertEquals(MealCounts(2, 4, 1), parsed.nextMonthMeals)
        assertEquals(450, parsed.cashRsd)
        assertEquals(LastTransaction("01.10.2026.", 0, 1, 0), parsed.lastTransaction)
        assertEquals("Marko Petrović", parsed.holderName)
        assertEquals("123456789", parsed.cardNumber)
        assertEquals("Elektrotehnički fakultet (ETF)", parsed.facultyName)
        assertEquals("3. godina", parsed.studyYear)
        assertEquals("209/22", parsed.indexNumber)
        assertEquals("22.10.2024.", parsed.issuedDate)
        assertEquals("31.10.2026.", parsed.expiryDate)
        assertEquals("31.10.2026.", parsed.renewalOrExpiryDate)
        assertFalse(parsed.mealsExpired)

        val json = parsed.toJson()
        assertFalse(json.contains("0000000000000"))
        assertTrue(json.contains("\"cashRsd\":450"))
        assertTrue(json.contains("\"breakfast\":5"))
    }

    @Test
    fun belgradeRolloverUsesNextMonthMealsInNewMonth() {
        val scan = sampleBelgradeScan(f2Hex = "1A0A 050803 19161B 020401")
        val parsed = StudentCardParser.parse(scan, today = LocalDate.of(2026, 11, 2))

        assertEquals(MealCounts(2, 4, 1), parsed.meals)
        assertNull(parsed.nextMonthMeals)
        assertNull(parsed.mealsLeftToBuy)
        assertTrue(parsed.mealsExpired)
    }

    @Test
    fun olderMonthMealsExpireInBelgradeButCarryOverInNoviSad() {
        val bgScan = sampleBelgradeScan(f2Hex = "1A08 050803 19161B 020401")
        val bgParsed = StudentCardParser.parse(bgScan, today = LocalDate.of(2026, 11, 2))
        assertEquals(MealCounts(0, 0, 0), bgParsed.meals)
        assertTrue(bgParsed.mealsExpired)

        val nsScan = bgScan.copy(
            files = bgScan.files + (0x01 to hex("02 01 1F 09 1A 02 323132353033303334")),
        )
        val nsParsed = StudentCardParser.parse(nsScan, today = LocalDate.of(2026, 11, 2))
        assertEquals(MealCounts(7, 12, 4), nsParsed.meals)
        assertFalse(nsParsed.mealsExpired)
    }

    @Test
    fun resolvesZeroBasedTransactionMonthCorrectly() {
        val scan = sampleBelgradeScan(
            f2Hex = "1A01 000000 1F1B1F 000000",
            f4Hex = "09001A 000100",
        )
        val parsed = StudentCardParser.parse(scan, today = LocalDate.of(2026, 1, 12))
        assertNotNull(parsed.lastTransaction)
        assertEquals("09.01.2026.", parsed.lastTransaction?.date)
    }

    @Test
    fun decodesSerbianDiacriticsInBothUtf8AndWindows1250() {
        val utf8Scan = sampleBelgradeScan().copy(
            files = sampleBelgradeScan().files + (0x00 to nameFile("ANA", "JOVANOVIĆ", charset = Charsets.UTF_8)),
        )
        assertEquals("Ana Jovanović", StudentCardParser.parse(utf8Scan, LocalDate.of(2026, 10, 15)).holderName)

        val allUtf8 = sampleBelgradeScan().copy(
            files = sampleBelgradeScan().files + (0x00 to nameFile("ĐORĐE", "ŠĆEKIĆ-ŽIŽIĆ", charset = Charsets.UTF_8)),
        )
        assertEquals("Đorđe Šćekić-Žižić", StudentCardParser.parse(allUtf8, LocalDate.of(2026, 10, 15)).holderName)

        val legacyScan = sampleBelgradeScan().copy(
            files = sampleBelgradeScan().files + (0x00 to nameFile("ČEDOMIR", "ĐORĐEVIĆ", charset = win1250)),
        )
        assertEquals("Čedomir Đorđević", StudentCardParser.parse(legacyScan, LocalDate.of(2026, 10, 15)).holderName)
    }

    @Test
    fun calculatesBelgradeTwoYearCardExpiryAccurately() {
        // Synthetic Belgrade card: issued 16.11.2025, file 0x01 = 01.11.2026 (first renewal), file 0x06 expiry = 000000
        val bgSynthetic = sampleBelgradeScan().copy(
            files = sampleBelgradeScan().files + mapOf(
                0x01 to hex("01 01 01 0A 1A 01 313030303030303031"), // 01.11.2026
                0x06 to pad("100B19 100B19 00 000000", 24),          // issued 16.11.2025
            ),
        )
        val parsedBg = StudentCardParser.parse(bgSynthetic, LocalDate.of(2026, 12, 30))
        assertEquals("16.11.2025.", parsedBg.issuedDate)
        assertEquals("01.11.2027.", parsedBg.expiryDate)

        // Belgrade card issued in January 2026 (same academic year 2025/26 -> expires 01.11.2027)
        val bgJan = bgSynthetic.copy(
            files = bgSynthetic.files + (0x06 to pad("0F011A 0F011A 00 000000", 24)),
        )
        assertEquals("01.11.2027.", StudentCardParser.parse(bgJan, LocalDate.of(2026, 12, 30)).expiryDate)

        // Future Belgrade card where 0x01 already writes 2-year expiry directly (16.11.2025 -> 01.11.2027)
        val bgDirect = bgSynthetic.copy(
            files = bgSynthetic.files + (0x01 to hex("01 01 01 0A 1B 01 313030303030303031")),
        )
        assertEquals("01.11.2027.", StudentCardParser.parse(bgDirect, LocalDate.of(2026, 12, 30)).expiryDate)

        // Novi Sad card writes 2-year expiry directly in 0x01 (issued 22.10.2024, 0x01 = 31.10.2026 -> stays 31.10.2026)
        val nsCard = sampleBelgradeScan().copy(
            files = sampleBelgradeScan().files + mapOf(
                0x01 to hex("02 01 1F 09 1A 02 323030303030303032"),
                0x06 to pad("160A18 160A18 00 1F0A1A", 24),
            ),
        )
        assertEquals("31.10.2026.", StudentCardParser.parse(nsCard, LocalDate.of(2026, 10, 15)).expiryDate)
    }

    @Test
    fun notificationRulesTriggerOnExpectedConditions() {
        assertNotNull(NotificationHelper.buildPurchaseReminder(LocalDate.of(2026, 12, 21)))
        assertNotNull(NotificationHelper.buildPurchaseReminder(LocalDate.of(2026, 12, 27)))
        assertNull(NotificationHelper.buildPurchaseReminder(LocalDate.of(2026, 12, 15)))

        assertNotNull(NotificationHelper.buildEndOfMonthMessage(MealCounts(1, 2, 0), LocalDate.of(2026, 12, 30)))
        assertNull(NotificationHelper.buildEndOfMonthMessage(MealCounts(0, 0, 0), LocalDate.of(2026, 12, 30)))
        assertNull(NotificationHelper.buildEndOfMonthMessage(MealCounts(2, 2, 2), LocalDate.of(2026, 12, 20)))

        assertNotNull(NotificationHelper.buildLowMealsMessage(MealCounts(0, 0, 0)))
        assertNotNull(NotificationHelper.buildLowMealsMessage(MealCounts(5, 1, 4)))
        assertNull(NotificationHelper.buildLowMealsMessage(MealCounts(3, 5, 4)))

        assertNotNull(NotificationHelper.buildExpiryMessage("01.11.2027.", LocalDate.of(2027, 10, 18)))
        assertNotNull(NotificationHelper.buildExpiryMessage("01.11.2027.", LocalDate.of(2027, 10, 29)))
        assertNull(NotificationHelper.buildExpiryMessage("01.11.2027.", LocalDate.of(2027, 10, 1)))
    }

    @Test
    fun handlesDesfireChainedFramesAndSkipsMedicalFileOnBelgradeCard() {
        val commands = mutableListOf<Int>()
        val slice0 = nameFile("ANA", "PETROVIĆ").copyOfRange(0, 72)
        val frames = ArrayDeque<ByteArray>().apply {
            // SELECT_APPLICATION -> 91 00
            addLast(hex("91 00"))
            // READ_DATA 0x01 (Beograd = 0x01)
            addLast(hex("01 01 01 0A 1A 01 313030303030303031 91 00"))
            // READ_DATA 0x02 (chained 91 AF + 91 00)
            addLast(hex("1A 0A 05 08 03 91 AF"))
            addLast(hex("19 16 1B 02 04 01 91 00"))
            // READ_DATA 0x08 (48 RSD)
            addLast(hex("00 00 30 00 00 00 91 00"))
            // READ_DATA 0x04
            addLast(hex("01 0A 1A 00 01 00 91 00"))
            // READ_DATA 0x06
            addLast(pad("100B19 100B19 00 000000", 24) + hex("91 00"))
            // READ_DATA 0x07
            addLast(pad("06 03 06 3230392F3232", 22) + hex("91 00"))
            // READ_DATA 0x00 slice (72 B)
            addLast(slice0 + hex("91 00"))
        }
        val reader = DesfireReader { apdu ->
            if ((apdu[1].toInt() and 0xFF) == 0xBD) commands.add(apdu[5].toInt() and 0xFF)
            frames.removeFirst()
        }
        val scan = reader.readStudentCard()
        assertFalse("Belgrade scan should skip 0x09", commands.contains(0x09))
        val parsed = StudentCardParser.parse(scan, today = LocalDate.of(2026, 10, 10))
        assertEquals("Ana Petrović", parsed.holderName)
        assertEquals(MealCounts(5, 8, 3), parsed.meals)
        assertEquals(48, parsed.cashRsd)
    }
}
