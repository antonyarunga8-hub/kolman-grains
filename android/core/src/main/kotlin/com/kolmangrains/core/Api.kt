package com.kolmangrains.core

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerializationException
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.serializer
import okhttp3.Call
import okhttp3.Callback
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** Something the person can be told. [status] 0 means the server could not be reached. */
class ApiException(val status: Int, message: String, val fields: Map<String, String> = emptyMap(), cause: Throwable? = null) : Exception(message, cause) {
    val offline get() = status == 0
    val signedOut get() = status == 401
}

val json = Json { ignoreUnknownKeys = true; coerceInputValues = true; explicitNulls = false }
fun body(vararg pairs: Pair<String, Any?>): JsonObject = buildJsonObject { for ((k, v) in pairs) when (v) { null -> put(k, null as String?); is Boolean -> put(k, v); is Number -> put(k, v); is JsonElement -> put(k, v); else -> put(k, v.toString()) } }

class Api(baseUrl: String, private val agent: String, val http: OkHttpClient = client(), private val token: () -> String?) {
    val base = baseUrl.trimEnd('/')

    suspend inline fun <reified T> get(path: String): T = decode(serializer(), send("GET", path, null))
    suspend inline fun <reified T> post(path: String, body: JsonObject = JsonObject(emptyMap())): T = decode(serializer(), send("POST", path, body.toString().toRequestBody(JSON)))
    suspend inline fun <reified T> patch(path: String, body: JsonObject): T = decode(serializer(), send("PATCH", path, body.toString().toRequestBody(JSON)))
    suspend fun delete(path: String) { send("DELETE", path, null) }
    suspend fun download(path: String): ByteArray = send("GET", path, null)
    suspend fun upload(path: String, name: String, bytes: ByteArray) { send("POST", path, MultipartBody.Builder().setType(MultipartBody.FORM).addFormDataPart("file", name, bytes.toRequestBody("application/octet-stream".toMediaType())).build()) }

    fun <T> decode(to: KSerializer<T>, bytes: ByteArray): T = try { json.decodeFromString(to, bytes.decodeToString()) } catch (e: SerializationException) { throw ApiException(500, "The server sent an answer this app does not understand. Check for an app update.", cause = e) }

    suspend fun send(method: String, path: String, body: RequestBody?): ByteArray {
        val request = Request.Builder().url("$base/api/v1$path").method(method, body).header("Accept", "application/json").header("User-Agent", agent).header("X-KG-Request", "1")
            .apply { token()?.let { header("Authorization", "Bearer $it") } }.build()
        val response = try { http.newCall(request).await() } catch (e: IOException) { throw offline(e) }
        return withContext(Dispatchers.IO) {
            response.use {
                val bytes = try { it.body?.bytes() ?: ByteArray(0) } catch (e: IOException) { throw offline(e) }
                if (!it.isSuccessful) throw failure(it.code, bytes)
                bytes
            }
        }
    }

    private fun offline(e: IOException) = ApiException(0, "We cannot reach Kolman Grains. Check your connection and try again.", cause = e)
    private fun failure(code: Int, bytes: ByteArray): ApiException {
        val error = runCatching { json.parseToJsonElement(bytes.decodeToString()) as JsonObject }.getOrNull()?.get("error") as? JsonObject
        val fields = (error?.get("fields") as? JsonObject)?.mapValues { it.value.asText().orEmpty() }.orEmpty()
        return ApiException(code, error?.text("message") ?: if (code == 503 || code == 404) "This service is not available yet. Please try again later." else "Something went wrong on our side. Please try again.", fields)
    }

    companion object {
        val JSON = "application/json; charset=utf-8".toMediaType()
        fun client(): OkHttpClient = OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).readTimeout(30, TimeUnit.SECONDS).followRedirects(false).build()
    }
}

suspend fun Call.await(): Response = suspendCancellableCoroutine { k ->
    k.invokeOnCancellation { cancel() }
    enqueue(object : Callback {
        override fun onFailure(call: Call, e: IOException) { if (!k.isCancelled) k.resumeWithException(e) }
        override fun onResponse(call: Call, response: Response) { k.resume(response) { _, r, _ -> r.close() } }
    })
}
