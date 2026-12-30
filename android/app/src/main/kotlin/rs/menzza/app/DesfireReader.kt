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
    val uidHex: String,
    val files: Map<Int, ByteArray>,
    val transactionCounter: Int?,
    val readErrors: Map<Int, String> = emptyMap(),
)

/**
 * Minimal ISO-DEP wrapped native MIFARE DESFire reader for Serbian student canteen cards
 * (application 0x00000D, unauthenticated read-only files).
 */
class DesfireReader(private val transceiver: ApduTransceiver) {

    fun readStudentCard(uid: ByteArray): RawCardScan {
        selectStudentApplication()

        val availableIds = runCatching { getFileIds() }.getOrElse { DEFAULT_FILE_IDS }
        val files = linkedMapOf<Int, ByteArray>()
        val errors = linkedMapOf<Int, String>()
        var counter: Int? = null

        for (fileId in TARGET_DATA_FILES) {
            if (fileId !in availableIds) continue
            runCatching { readFullFile(fileId) }
                .onSuccess { files[fileId] = it }
                .onFailure { errors[fileId] = it.message ?: it.javaClass.simpleName }
        }

        if (FILE_COUNTER in availableIds) {
            runCatching { getValue(FILE_COUNTER) }
                .onSuccess { counter = it }
                .onFailure { errors[FILE_COUNTER] = it.message ?: it.javaClass.simpleName }
        }

        if (files.isEmpty()) {
            throw NotStudentCardException("Nijedan fajl sa studentske kartice nije mogao da se očita.")
        }

        return RawCardScan(
            uidHex = uid.toHexUpper(),
            files = files,
            transactionCounter = counter,
            readErrors = errors,
        )
    }

    private fun selectStudentApplication() {
        // Primary wire order for AID 0x00000D is 0D 00 00.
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

    private fun getFileIds(): List<Int> =
        command(INS_GET_FILE_IDS).map { it.toInt() and 0xFF }

    /**
     * DESFire READ_DATA with offset=0 and length=0 reads the entire file across 91 AF frames.
     */
    private fun readFullFile(fileId: Int): ByteArray =
        command(
            INS_READ_DATA,
            byteArrayOf(fileId.toByte(), 0x00, 0x00, 0x00, 0x00, 0x00, 0x00),
        )

    private fun getValue(fileId: Int): Int {
        val data = command(INS_GET_VALUE, byteArrayOf(fileId.toByte()))
        if (data.size != 4) throw IOException("Neočekivana dužina brojača: ${data.size}")
        return (data[0].toInt() and 0xFF) or
            ((data[1].toInt() and 0xFF) shl 8) or
            ((data[2].toInt() and 0xFF) shl 16) or
            ((data[3].toInt() and 0xFF) shl 24)
    }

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
        private const val INS_GET_FILE_IDS = 0x6F
        private const val INS_READ_DATA = 0xBD
        private const val INS_GET_VALUE = 0x6C
        private const val INS_ADDITIONAL_FRAME = 0xAF
        private const val MAX_FRAMES = 32

        private const val FILE_COUNTER = 0x03
        private val TARGET_DATA_FILES = listOf(0x00, 0x01, 0x02, 0x04, 0x06, 0x07, 0x08, 0x09)
        private val DEFAULT_FILE_IDS = listOf(0x00, 0x01, 0x02, 0x03, 0x04, 0x06, 0x07, 0x08, 0x09)

        private val AID_WIRE_PRIMARY = byteArrayOf(0x0D, 0x00, 0x00)
        private val AID_WIRE_FALLBACK = byteArrayOf(0x00, 0x00, 0x0D)

        fun readFromIsoDep(isoDep: IsoDep, uid: ByteArray): RawCardScan {
            isoDep.connect()
            try {
                isoDep.timeout = 4000
                return DesfireReader { apdu -> isoDep.transceive(apdu) }.readStudentCard(uid)
            } finally {
                runCatching { isoDep.close() }
            }
        }
    }
}

internal fun ByteArray.toHexUpper(): String {
    val chars = CharArray(size * 2)
    val hex = "0123456789ABCDEF"
    for (i in indices) {
        val v = this[i].toInt() and 0xFF
        chars[i * 2] = hex[v ushr 4]
        chars[i * 2 + 1] = hex[v and 0x0F]
    }
    return String(chars)
}
