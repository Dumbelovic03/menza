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

    private fun nameFile(first: String, last: String, jmbg: String = "0101000710000"): ByteArray {
        val out = ByteArray(256)
        var pos = 0
        for (part in listOf(first, last, jmbg)) {
            val bytes = part.toByteArray(win1250)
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
        counter: Int? = 123,
    ): RawCardScan = RawCardScan(
        uidHex = "04112233445566",
        files = mapOf(
            0x00 to nameFile("MARKO", "PETROVIĆ"),
            0x01 to hex("01 01 1F 09 1A 01 313233343536373839"),
            0x02 to hex(f2Hex),
            0x04 to hex(f4Hex),
            0x06 to pad("160A18 160A18 00 1F0A1A", 24),
            0x07 to pad("06 03 06 3230392F3232", 22),
            0x08 to hex(f8Hex),
        ),
        transactionCounter = counter,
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
        assertEquals(123, parsed.transactionCounter)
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
        assertFalse(json.contains("0101000710000"))
        assertTrue(json.contains("\"cashRsd\":450"))
        assertTrue(json.contains("\"breakfast\":5"))

        // Anonymized dump must exclude 0x00 and mask card number & index
        assertFalse(parsed.anonymizedDump.contains("0x00"))
        assertFalse(parsed.anonymizedDump.contains("313233343536373839"))
        assertFalse(parsed.anonymizedDump.contains("3230392F3232"))
        assertTrue(parsed.anonymizedDump.contains("0x02 (11 B): 1A0A05080319161B020401"))
        assertTrue(parsed.anonymizedDump.contains("0x08 (6 B): 0001C2000000"))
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
    fun olderMonthMealsExpireToZero() {
        val scan = sampleBelgradeScan(f2Hex = "1A08 050803 19161B 020401")
        val parsed = StudentCardParser.parse(scan, today = LocalDate.of(2026, 11, 2))

        assertEquals(MealCounts(0, 0, 0), parsed.meals)
        assertTrue(parsed.mealsExpired)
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
    fun handlesDesfireChainedFramesInReader() {
        val frames = ArrayDeque<ByteArray>().apply {
            // SELECT_APPLICATION -> 91 00
            addLast(hex("91 00"))
            // GET_FILE_IDS -> [0x02, 0x08] 91 00
            addLast(hex("02 08 91 00"))
            // READ_DATA 0x02 -> first part 91 AF, second part 91 00
            addLast(hex("1A 0A 05 08 03 91 AF"))
            addLast(hex("19 16 1B 02 04 01 91 00"))
            // READ_DATA 0x08 -> 48 RSD 91 00
            addLast(hex("00 00 30 00 00 00 91 00"))
        }
        val reader = DesfireReader { frames.removeFirst() }
        val scan = reader.readStudentCard(hex("04AA"))
        val parsed = StudentCardParser.parse(scan, today = LocalDate.of(2026, 10, 10))
        assertEquals(MealCounts(5, 8, 3), parsed.meals)
        assertEquals(48, parsed.cashRsd)
    }
}
