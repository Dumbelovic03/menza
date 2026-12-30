package rs.menzza.app

import java.nio.charset.Charset
import java.time.LocalDate
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.util.Locale

data class MealCounts(
    val breakfast: Int,
    val lunch: Int,
    val dinner: Int,
) {
    fun hasAny(): Boolean = breakfast > 0 || lunch > 0 || dinner > 0
}

data class LastTransaction(
    val date: String,
    val breakfast: Int,
    val lunch: Int,
    val dinner: Int,
)

data class ParsedStudentCard(
    val cityCode: Int?,
    val cityName: String?,
    val meals: MealCounts,
    val mealsLeftToBuy: MealCounts?,
    val nextMonthMeals: MealCounts?,
    val balanceMonth: String?,
    val mealsExpired: Boolean,
    val cashRsd: Int?,
    val lastTransaction: LastTransaction?,
    val transactionCounter: Int?,
    val holderName: String?,
    val cardNumber: String?,
    val facultyName: String?,
    val studyYear: String?,
    val indexNumber: String?,
    val issuedDate: String?,
    val renewedDate: String?,
    val expiryDate: String?,
    val renewalOrExpiryDate: String?,
    val medicalCheckDate: String?,
    val anonymizedDump: String,
) {
    fun toJson(): String = buildString {
        append('{')
        val fields = mutableListOf<String>()
        fields.add(kv("cityCode", cityCode))
        fields.add(kv("cityName", cityName))
        fields.add("\"meals\":${meals.toJson()}")
        fields.add("\"mealsLeftToBuy\":${mealsLeftToBuy?.toJson() ?: "null"}")
        fields.add("\"nextMonthMeals\":${nextMonthMeals?.toJson() ?: "null"}")
        fields.add(kv("balanceMonth", balanceMonth))
        fields.add("\"mealsExpired\":$mealsExpired")
        fields.add(kv("cashRsd", cashRsd))
        fields.add("\"lastTransaction\":${lastTransaction?.toJson() ?: "null"}")
        fields.add(kv("transactionCounter", transactionCounter))
        fields.add(kv("holderName", holderName))
        fields.add(kv("cardNumber", cardNumber))
        fields.add(kv("facultyName", facultyName))
        fields.add(kv("studyYear", studyYear))
        fields.add(kv("indexNumber", indexNumber))
        fields.add(kv("issuedDate", issuedDate))
        fields.add(kv("renewedDate", renewedDate))
        fields.add(kv("expiryDate", expiryDate))
        fields.add(kv("renewalOrExpiryDate", renewalOrExpiryDate))
        fields.add(kv("medicalCheckDate", medicalCheckDate))
        fields.add(kv("anonymizedDump", anonymizedDump))
        append(fields.joinToString(","))
        append('}')
    }

    private fun MealCounts.toJson(): String =
        """{"breakfast":$breakfast,"lunch":$lunch,"dinner":$dinner}"""

    private fun LastTransaction.toJson(): String =
        """{"date":${jsonStr(date)},"breakfast":$breakfast,"lunch":$lunch,"dinner":$dinner}"""

    private fun kv(key: String, value: String?): String =
        "${jsonStr(key)}:${if (value == null) "null" else jsonStr(value)}"

    private fun kv(key: String, value: Int?): String =
        "${jsonStr(key)}:${value?.toString() ?: "null"}"

    private fun jsonStr(value: String): String = buildString(value.length + 2) {
        append('"')
        for (ch in value) {
            when (ch) {
                '"' -> append("\\\"")
                '\\' -> append("\\\\")
                '\n' -> append("\\n")
                '\r' -> append("\\r")
                '\t' -> append("\\t")
                else -> if (ch.code < 0x20) append("\\u%04x".format(ch.code)) else append(ch)
            }
        }
        append('"')
    }
}

object StudentCardParser {
    private val WIN1250: Charset = Charset.forName("windows-1250")
    private val SR_LOCALE: Locale = Locale("sr", "RS")
    private val DATE_FMT: DateTimeFormatter = DateTimeFormatter.ofPattern("dd.MM.yyyy.")

    private const val CITY_BEOGRAD = 0x01
    private const val CITY_NOVI_SAD = 0x02

    private val BG_FACULTIES = mapOf(
        1 to "Arhitektonski fakultet",
        3 to "Građevinski fakultet",
        5 to "Ekonomski fakultet",
        6 to "Elektrotehnički fakultet (ETF)",
        7 to "Mašinski fakultet",
        8 to "Medicinski fakultet",
        9 to "Poljoprivredni fakultet",
        12 to "Saobraćajni fakultet",
        13 to "Stomatološki fakultet",
        14 to "Tehnološko-metalurški fakultet (TMF)",
        16 to "Fakultet bezbednosti",
        17 to "Fakultet organizacionih nauka (FON)",
        19 to "Farmaceutski fakultet",
        23 to "Šumarski fakultet",
        27 to "Učiteljski fakultet",
        29 to "Fizički fakultet",
        32 to "Matematički fakultet",
        42 to "VIŠER",
        58 to "Biološki fakultet",
    )

    private val NS_FACULTIES = mapOf(
        1 to "Fakultet tehničkih nauka (FTN)",
        2 to "Filozofski fakultet",
        3 to "Medicinski fakultet",
        4 to "Prirodno-matematički fakultet (PMF)",
        5 to "Pravni fakultet",
        6 to "Poljoprivredni fakultet",
        8 to "Tehnološki fakultet",
        9 to "Akademija umetnosti",
        15 to "Ekonomski fakultet",
        21 to "Visoka tehnička škola (VTŠ)",
        24 to "Fakultet sporta i fizičkog vaspitanja",
    )

    fun parse(scan: RawCardScan, today: LocalDate = LocalDate.now()): ParsedStudentCard {
        val f0 = scan.files[0x00]
        val f1 = scan.files[0x01]
        val f2 = scan.files[0x02]
        val f4 = scan.files[0x04]
        val f6 = scan.files[0x06]
        val f7 = scan.files[0x07]
        val f8 = scan.files[0x08]
        val f9 = scan.files[0x09]

        val holderName = parseHolderName(f0)

        val cityCode = f1?.takeIf { it.size >= 6 }?.let { b ->
            val c0 = u8(b, 0)
            val c5 = u8(b, 5)
            if (c0 == c5 && (c0 == CITY_BEOGRAD || c0 == CITY_NOVI_SAD)) c0 else c0
        }
        val cityName = when (cityCode) {
            CITY_BEOGRAD -> "Beograd"
            CITY_NOVI_SAD -> "Novi Sad"
            else -> null
        }

        val renewalOrExpiryDate = f1?.takeIf { it.size >= 5 }?.let { b ->
            // File 0x01 stores a 0-based month (0 = Jan .. 11 = Dec).
            safeDate(2000 + u8(b, 4), u8(b, 3) + 1, u8(b, 2))?.format(DATE_FMT)
        }
        val cardNumber = f1?.takeIf { it.size > 6 }?.let { b ->
            String(b, 6, b.size - 6, Charsets.US_ASCII)
                .trim { it == '\u0000' || it.isWhitespace() }
                .ifEmpty { null }
        }

        val balance = parseMeals(f2, cityCode, today)
        val cashRsd = f8?.takeIf { it.size >= 3 }?.let { b ->
            (u8(b, 0) shl 16) or (u8(b, 1) shl 8) or u8(b, 2)
        }
        val lastTransaction = parseLastTransaction(f4, balance.cardYearMonth, today)

        val issuedDate = f6?.takeIf { it.size >= 3 }?.let { parseDmy1Based(it, 0)?.format(DATE_FMT) }
        val renewedDate = f6?.takeIf { it.size >= 6 }?.let { parseDmy1Based(it, 3)?.format(DATE_FMT) }
        val expiryDate = f6?.takeIf { it.size >= 10 }?.let { parseDmy1Based(it, 7)?.format(DATE_FMT) }

        val (facultyName, studyYear, indexNumber) = parseStudy(f7, cityCode)

        val medicalCheckDate = f9?.takeIf { it.size >= 4 && u8(it, 3) == 1 }?.let {
            parseDmy1Based(it, 0)?.format(DATE_FMT)
        }

        return ParsedStudentCard(
            cityCode = cityCode,
            cityName = cityName,
            meals = balance.meals,
            mealsLeftToBuy = balance.leftToBuy,
            nextMonthMeals = balance.nextMonth,
            balanceMonth = balance.cardYearMonth?.toString(),
            mealsExpired = balance.expired,
            cashRsd = cashRsd,
            lastTransaction = lastTransaction,
            transactionCounter = scan.transactionCounter,
            holderName = holderName,
            cardNumber = cardNumber,
            facultyName = facultyName,
            studyYear = studyYear,
            indexNumber = indexNumber,
            issuedDate = issuedDate,
            renewedDate = renewedDate,
            expiryDate = expiryDate,
            renewalOrExpiryDate = renewalOrExpiryDate,
            medicalCheckDate = medicalCheckDate,
            anonymizedDump = buildAnonymizedDump(scan),
        )
    }

    private data class ParsedBalance(
        val meals: MealCounts,
        val leftToBuy: MealCounts?,
        val nextMonth: MealCounts?,
        val cardYearMonth: YearMonth?,
        val expired: Boolean,
    )

    private fun parseMeals(bytes: ByteArray?, cityCode: Int?, today: LocalDate): ParsedBalance {
        if (bytes == null || bytes.size < 11) {
            return ParsedBalance(MealCounts(0, 0, 0), null, null, null, false)
        }
        val rawYear = u8(bytes, 0)
        val rawMonth = u8(bytes, 1)
        if (rawYear == 0 || rawMonth !in 1..12) {
            return ParsedBalance(MealCounts(0, 0, 0), null, null, null, false)
        }

        val cardYm = YearMonth.of(2000 + rawYear, rawMonth)
        val todayYm = YearMonth.from(today)

        val current = MealCounts(u8(bytes, 2), u8(bytes, 3), u8(bytes, 4))
        val remaining = MealCounts(u8(bytes, 5), u8(bytes, 6), u8(bytes, 7))
        val next = MealCounts(u8(bytes, 8), u8(bytes, 9), u8(bytes, 10))

        return when {
            !cardYm.isBefore(todayYm) -> ParsedBalance(
                meals = current,
                leftToBuy = remaining,
                nextMonth = next.takeIf { it.hasAny() },
                cardYearMonth = cardYm,
                expired = false,
            )

            cardYm.plusMonths(1) == todayYm -> {
                if (cityCode == CITY_NOVI_SAD) {
                    ParsedBalance(
                        meals = MealCounts(
                            current.breakfast + next.breakfast,
                            current.lunch + next.lunch,
                            current.dinner + next.dinner,
                        ),
                        leftToBuy = null,
                        nextMonth = null,
                        cardYearMonth = cardYm,
                        expired = false,
                    )
                } else {
                    // Belgrade: previous month's unused meals expire; next-month meals become active.
                    ParsedBalance(
                        meals = next,
                        leftToBuy = null,
                        nextMonth = null,
                        cardYearMonth = cardYm,
                        expired = current.hasAny(),
                    )
                }
            }

            else -> ParsedBalance(
                meals = MealCounts(0, 0, 0),
                leftToBuy = null,
                nextMonth = null,
                cardYearMonth = cardYm,
                expired = current.hasAny() || next.hasAny(),
            )
        }
    }

    private fun parseLastTransaction(
        bytes: ByteArray?,
        balanceYm: YearMonth?,
        today: LocalDate,
    ): LastTransaction? {
        if (bytes == null || bytes.size < 6) return null
        val day = u8(bytes, 0)
        val rawMonth = u8(bytes, 1)
        val year = u8(bytes, 2)
        if (year == 0 || day == 0) return null

        val oneBased = safeDate(2000 + year, rawMonth, day)
        val zeroBased = safeDate(2000 + year, rawMonth + 1, day)

        val candidates = listOfNotNull(oneBased, zeroBased).distinct()
        if (candidates.isEmpty()) return null

        val notFuture = candidates.filter { !it.isAfter(today) }
        val pool = if (notFuture.isNotEmpty()) notFuture else candidates
        val resolved = when {
            pool.size == 1 -> pool.first()
            balanceYm != null && pool.any { YearMonth.from(it) == balanceYm } ->
                pool.first { YearMonth.from(it) == balanceYm }
            else -> pool.first()
        }

        return LastTransaction(
            date = resolved.format(DATE_FMT),
            breakfast = u8(bytes, 3),
            lunch = u8(bytes, 4),
            dinner = u8(bytes, 5),
        )
    }

    /**
     * File 0x00 contains length-prefixed Windows-1250 strings: first name, last name, (and JMBG).
     * We intentionally read only first + last name and never parse or expose JMBG.
     */
    private fun parseHolderName(bytes: ByteArray?): String? {
        if (bytes == null || bytes.size < 2) return null
        var offset = 0
        val parts = mutableListOf<String>()
        repeat(2) {
            if (offset >= bytes.size) return@repeat
            val len = u8(bytes, offset)
            offset += 1
            if (len == 0 || offset + len > bytes.size) return@repeat
            val raw = String(bytes, offset, len, WIN1250).trim { it == '\u0000' || it.isWhitespace() }
            if (raw.isNotEmpty()) parts.add(titleCase(raw))
            offset += len
        }
        return parts.joinToString(" ").ifEmpty { null }
    }

    private fun parseStudy(bytes: ByteArray?, cityCode: Int?): Triple<String?, String?, String?> {
        if (bytes == null || bytes.size < 3) return Triple(null, null, null)
        val facultyId = u8(bytes, 0)
        val yearRaw = u8(bytes, 1)
        val indexLen = u8(bytes, 2)

        val facultyName = if (facultyId == 0) {
            null
        } else {
            val table = if (cityCode == CITY_NOVI_SAD) NS_FACULTIES else BG_FACULTIES
            table[facultyId] ?: "Fakultet #$facultyId"
        }

        val studyYear = when {
            yearRaw in 1..6 -> "$yearRaw. godina"
            yearRaw >= 10 -> "Master / dokt. (${yearRaw - 9}. god.)"
            else -> null
        }

        val indexNumber = if (indexLen in 1..32 && 3 + indexLen <= bytes.size) {
            String(bytes, 3, indexLen, WIN1250)
                .trim { it == '\u0000' || it.isWhitespace() }
                .ifEmpty { null }
        } else {
            null
        }

        return Triple(facultyName, studyYear, indexNumber)
    }

    /**
     * Builds a privacy-safe hex dump for troubleshooting: omits file 0x00 (name/JMBG),
     * masks card number bytes in 0x01 and index bytes in 0x07, and omits UID.
     */
    private fun buildAnonymizedDump(scan: RawCardScan): String = buildString {
        appendLine("Menzza NFC dump (anonimizovan)")
        for ((id, data) in scan.files.toSortedMap()) {
            if (id == 0x00) continue
            val masked = when (id) {
                0x01 -> data.copyOf().also { arr ->
                    for (i in 6 until arr.size) arr[i] = 0x00
                }
                0x07 -> data.copyOf().also { arr ->
                    for (i in 3 until arr.size) arr[i] = 0x00
                }
                else -> data
            }
            appendLine("0x%02X (%d B): %s".format(id, data.size, masked.toHexUpper()))
        }
        scan.transactionCounter?.let { appendLine("0x03 (val): $it") }
        if (scan.readErrors.isNotEmpty()) {
            for ((id, err) in scan.readErrors.toSortedMap()) {
                appendLine("0x%02X err: $err".format(id))
            }
        }
    }.trimEnd()

    private fun parseDmy1Based(bytes: ByteArray, offset: Int): LocalDate? =
        safeDate(2000 + u8(bytes, offset + 2), u8(bytes, offset + 1), u8(bytes, offset))

    private fun safeDate(year: Int, month: Int, day: Int): LocalDate? {
        if (year !in 2001..2099 || month !in 1..12 || day !in 1..31) return null
        return runCatching { LocalDate.of(year, month, day) }.getOrNull()
    }

    private fun titleCase(input: String): String =
        input.lowercase(SR_LOCALE)
            .split(Regex("\\s+"))
            .joinToString(" ") { word ->
                word.replaceFirstChar { ch -> ch.titlecase(SR_LOCALE) }
            }

    private fun u8(bytes: ByteArray, index: Int): Int = bytes[index].toInt() and 0xFF
}
