package rs.menzza.app

import android.nfc.tech.IsoDep
import java.io.IOException

fun interface ApduTransceiver {
    @Throws(IOException::class)
    fun transceive(command: ByteArray): ByteArray
}

class DesfireStatusException(val sw1: Int, val sw2: Int) :
    IOException("DESFire status %02X%02X".format(sw1, sw2))

class NotStudentCardException(message: String) : IOException(message)

data class RawCardScan(
    val files: Map<Int, ByteArray>,
)

/**
 * Fast ISO-DEP wrapped native MIFARE DESFire reader for Serbian student canteen cards
 * (application 0x00000D, unauthenticated read-only files).
 *
 * Optimizations:
 * - Reads file 0x01 first (15 B) to detect cityCode immediately.
 * - Reads only the first 72 B of file 0x00 (holder first + last name, skipping trailing JMBG/padding;
 *   falls back to full file read only if names exceed 70 B).
 * - Skips file 0x09 (128 B medical check) on Belgrade cards where it is unused.
 */
class DesfireReader(private val transceiver: ApduTransceiver) {

    fun readStudentCard(): RawCardScan {
        selectStudentApplication()

        val files = linkedMapOf<Int, ByteArray>()

        // 1. Read 0x01 first so we know cityCode (0x01 = Beograd, 0x02 = Novi Sad)
        runCatching { readFullFile(0x01) }.onSuccess { files[0x01] = it }
        val cityCode = files[0x01]?.takeIf { it.isNotEmpty() }?.let { it[0].toInt() and 0xFF }

        // 2. Read core balance & study files (small 6–24 B single-frame reads)
        for (fileId in CORE_FILES) {
            runCatching { readFullFile(fileId) }.onSuccess { files[fileId] = it }
        }

        // 3. Read holder name slice from 0x00 (first 72 B = 1-2 frames instead of 5 frames)
        runCatching { readHolderNameSlice() }.onSuccess { files[0x00] = it }

        // 4. Read medical check 0x09 (128 B) only for non-Belgrade cards (e.g. Novi Sad)
        if (cityCode != CITY_BEOGRAD) {
            runCatching { readFullFile(0x09) }.onSuccess { files[0x09] = it }
        }

        if (files.isEmpty() || (0x02 !in files && 0x08 !in files && 0x01 !in files)) {
            throw NotStudentCardException("Nijedan fajl sa studentske kartice nije mogao da se očita.")
        }

        return RawCardScan(files = files)
    }

    private fun readHolderNameSlice(): ByteArray {
        val slice = runCatching { readData(0x00, offset = 0, length = NAME_SLICE_BYTES) }
            .getOrElse { return readFullFile(0x00) }
        if (slice.size < 2) return slice
        val len1 = slice[0].toInt() and 0xFF
        val secondLenIdx = 1 + len1
        if (secondLenIdx >= slice.size) return readFullFile(0x00)
        val len2 = slice[secondLenIdx].toInt() and 0xFF
        return if (secondLenIdx + 1 + len2 <= slice.size) slice else readFullFile(0x00)
    }

    private fun selectStudentApplication() {
        if (trySelectAid(AID_WIRE_PRIMARY)) return
        if (trySelectAid(AID_WIRE_FALLBACK)) return

        val aids = runCatching { getApplicationIds() }.getOrDefault(emptyList())
        val match = aids.firstOrNull {
            it.contentEquals(AID_WIRE_PRIMARY) || it.contentEquals(AID_WIRE_FALLBACK)
        }
        if (match != null && trySelectAid(match)) return

        throw NotStudentCardException("Ovo ne izgleda kao studentska kartica za menzu.")
    }

    private fun trySelectAid(aidWire: ByteArray): Boolean =
        runCatching {
            command(INS_SELECT_APPLICATION, aidWire)
            true
        }.getOrDefault(false)

    private fun getApplicationIds(): List<ByteArray> {
        val raw = command(INS_GET_APPLICATION_IDS)
        if (raw.size % 3 != 0) return emptyList()
        return List(raw.size / 3) { i -> raw.copyOfRange(i * 3, i * 3 + 3) }
    }

    private fun readFullFile(fileId: Int): ByteArray = readData(fileId, offset = 0, length = 0)

    private fun readData(fileId: Int, offset: Int, length: Int): ByteArray =
        command(
            INS_READ_DATA,
            byteArrayOf(
                fileId.toByte(),
                (offset and 0xFF).toByte(),
                ((offset ushr 8) and 0xFF).toByte(),
                ((offset ushr 16) and 0xFF).toByte(),
                (length and 0xFF).toByte(),
                ((length ushr 8) and 0xFF).toByte(),
                ((length ushr 16) and 0xFF).toByte(),
            ),
        )

    private fun command(instruction: Int, data: ByteArray = ByteArray(0)): ByteArray {
        val chunks = mutableListOf<ByteArray>()
        var totalSize = 0
        var apdu = wrapNative(instruction, data)

        for (step in 0 until MAX_FRAMES) {
            val response = transceiver.transceive(apdu)
            if (response.size < 2) throw IOException("Prekratak odgovor kartice (${response.size} B)")
            val sw1 = response[response.size - 2].toInt() and 0xFF
            val sw2 = response[response.size - 1].toInt() and 0xFF
            val bodySize = response.size - 2
            if (bodySize > 0) {
                chunks.add(response.copyOfRange(0, bodySize))
                totalSize += bodySize
            }
            when {
                sw1 == 0x90 && sw2 == 0x00 -> return concat(chunks, totalSize)
                sw1 == 0x91 && sw2 == 0x00 -> return concat(chunks, totalSize)
                sw1 == 0x91 && sw2 == INS_ADDITIONAL_FRAME -> apdu = wrapNative(INS_ADDITIONAL_FRAME, ByteArray(0))
                else -> throw DesfireStatusException(sw1, sw2)
            }
        }
        throw IOException("Previše frejmova u odgovoru kartice.")
    }

    private fun wrapNative(instruction: Int, data: ByteArray): ByteArray =
        if (data.isEmpty()) {
            byteArrayOf(0x90.toByte(), instruction.toByte(), 0x00, 0x00, 0x00)
        } else {
            byteArrayOf(0x90.toByte(), instruction.toByte(), 0x00, 0x00, data.size.toByte()) + data + 0x00
        }

    private fun concat(chunks: List<ByteArray>, totalSize: Int): ByteArray {
        val result = ByteArray(totalSize)
        var offset = 0
        for (chunk in chunks) {
            chunk.copyInto(result, offset)
            offset += chunk.size
        }
        return result
    }

    companion object {
        private const val INS_GET_APPLICATION_IDS = 0x6A
        private const val INS_SELECT_APPLICATION = 0x5A
        private const val INS_READ_DATA = 0xBD
        private const val INS_ADDITIONAL_FRAME = 0xAF
        private const val MAX_FRAMES = 32

        private const val CITY_BEOGRAD = 0x01
        private const val NAME_SLICE_BYTES = 72
        private val CORE_FILES = intArrayOf(0x02, 0x08, 0x04, 0x06, 0x07)

        private val AID_WIRE_PRIMARY = byteArrayOf(0x0D, 0x00, 0x00)
        private val AID_WIRE_FALLBACK = byteArrayOf(0x00, 0x00, 0x0D)

        fun readFromIsoDep(isoDep: IsoDep): RawCardScan {
            isoDep.connect()
            try {
                isoDep.timeout = 3500
                return DesfireReader { apdu -> isoDep.transceive(apdu) }.readStudentCard()
            } finally {
                runCatching { isoDep.close() }
            }
        }
    }
}
