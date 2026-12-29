package com.kolmangrains.core

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.KSerializer
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.serializer
import java.net.URLEncoder
import java.util.UUID

/** Small string storage. The app gives one that encrypts and one that does not. */
interface Store { fun read(key: String): String?; fun write(key: String, value: String?) }

/** Data plus when it was fetched. [stale] means the phone could not get a newer copy. */
data class Loaded<T>(val value: T, val savedAt: Long, val stale: Boolean)
@Serializable private data class Saved(val at: Long, val body: String)
@Serializable private data class Session(val token: String, val user: User)

sealed interface Sent { data class Delivered(val reference: String) : Sent; data object Queued : Sent }

/**
 * Everything the app can do, with no Android in it.
 * Public content is kept for offline reading. Customer and staff records are never written to the phone.
 * Unsent enquiries and the session live in [secure].
 */
class Kolman(baseUrl: String, agent: String, private val secure: Store, private val cache: Store, private val now: () -> Long = System::currentTimeMillis) {
    private var session: Session? = secure.read(SESSION)?.let { runCatching { json.decodeFromString<Session>(it) }.getOrNull() }
    val api = Api(baseUrl, agent) { session?.token }
    private val _user = MutableStateFlow(session?.user); val user: StateFlow<User?> = _user.asStateFlow()
    private val _waiting = MutableStateFlow(outbox().size); val waiting: StateFlow<Int> = _waiting.asStateFlow()
    private val sending = Mutex()

    /* ── Session ───────────────────────────────────────────────────────── */
    private fun keep(s: Session?) { session = s; secure.write(SESSION, s?.let { json.encodeToString(it) }); _user.value = s?.user }
    suspend fun signIn(email: String, password: String): User {
        val r = api.post<LoginResult>("/auth/login", body("email" to email.trim(), "password" to password, "client" to "mobile"))
        keep(Session(r.token, r.user)); return r.user
    }
    suspend fun register(name: String, email: String, phone: String) = api.post<Message>("/auth/register", body("name" to name, "email" to email, "phone" to phone)).message
    suspend fun forgot(email: String) = api.post<Message>("/auth/forgot", body("email" to email)).message
    /** Signs out on this phone even with no connection. The server session then ends by itself. */
    suspend fun signOut() { try { api.post<JsonObject>("/auth/logout") } catch (_: ApiException) { } finally { keep(null) } }
    /** Picks up a changed role or a suspended account. */
    suspend fun refreshUser() { val s = session ?: return; signedIn { val u = api.get<User>("/auth/me"); if (session?.token == s.token) keep(s.copy(user = u)) } }

    /** Runs a request that needs an account. If the server says the session is over, so does the app. */
    suspend fun <T> signedIn(block: suspend Api.() -> T): T {
        val token = session?.token
        try { return api.block() } catch (e: ApiException) { if (e.signedOut && session?.token == token) keep(null); throw e }
    }

    /* ── Public content, readable offline ──────────────────────────────── */
    suspend fun ranges() = cached("/public/ranges", Rows.serializer(ProductRange.serializer())).map { it.rows }
    suspend fun products() = cached("/public/products", Rows.serializer(Product.serializer())).map { it.rows }
    suspend fun guides() = cached("/public/guides", Rows.serializer(Guide.serializer())).map { it.rows }
    suspend fun guide(slug: String) = cached("/public/guides/$slug", Guide.serializer())
    /** Stores every guide so that they can be read in a place with no signal. */
    suspend fun saveGuides(): Int { val list = guides(); if (list.stale) throw ApiException(0, "Connect to the internet to save the guides."); for (g in list.value) if (guide(g.slug).stale) throw ApiException(0, "The connection dropped. Try again to save the rest."); return list.value.size }
    private suspend fun <T> cached(path: String, type: KSerializer<T>): Loaded<T> {
        val old = cache.read(path)?.let { runCatching { json.decodeFromString<Saved>(it) }.getOrNull() }
        return try {
            val text = api.send("GET", path, null).decodeToString(); val value = api.decode(type, text.encodeToByteArray()); val at = now()
            cache.write(path, json.encodeToString(Saved(at, text))); Loaded(value, at, false)
        } catch (e: ApiException) {
            // A copy is better than nothing when the phone is offline or the service is down, but not when the item is gone.
            if (old == null || (e.status in 400..499)) throw e
            Loaded(runCatching { api.decode(type, old.body.encodeToByteArray()) }.getOrElse { throw e }, old.at, true)
        }
    }
    private fun <A, B> Loaded<A>.map(f: (A) -> B) = Loaded(f(value), savedAt, stale)

    /* ── Enquiries, written with or without a signal ───────────────────── */
    fun newDraft(name: String, email: String, phone: String, organisation: String, country: String, subject: String, interest: String, message: String) =
        EnquiryDraft(UUID.randomUUID().toString(), name.trim(), email.trim(), phone.trim(), organisation, country.trim(), subject, interest, message.trim())
    fun outbox(): List<EnquiryDraft> = secure.read(OUTBOX)?.let { runCatching { json.decodeFromString(ListSerializer(EnquiryDraft.serializer()), it) }.getOrNull() }.orEmpty()
    private fun saveOutbox(list: List<EnquiryDraft>) { secure.write(OUTBOX, list.takeIf { it.isNotEmpty() }?.let { json.encodeToString(it) }); _waiting.value = list.size }
    private suspend fun deliver(d: EnquiryDraft) = api.post<Created>("/public/enquiries", json.encodeToJsonElement(d).jsonObject).reference
    suspend fun sendEnquiry(d: EnquiryDraft): Sent = sending.withLock {
        try { Sent.Delivered(deliver(d)) } catch (e: ApiException) {
            if (!e.offline && e.status < 500) throw e                       // the server refused it: the person must fix it
            saveOutbox(outbox().filter { it.clientId != d.clientId } + d); Sent.Queued
        }
    }
    /** Returns true when nothing is left to send. A refused enquiry stays, so nothing is lost without the person knowing. */
    suspend fun flush(): Boolean = sending.withLock {
        for (d in outbox()) try { deliver(d); saveOutbox(outbox().filter { it.clientId != d.clientId }) } catch (e: ApiException) { if (e.offline || e.status >= 500 || e.status == 429) return@withLock false }
        outbox().isEmpty()
    }
    fun discard(clientId: String) = saveOutbox(outbox().filter { it.clientId != clientId })

    /* ── Customer ──────────────────────────────────────────────────────── */
    suspend fun summary() = signedIn { get<Summary>("/me/summary") }
    suspend fun quotations() = signedIn { get<Rows<Quotation>>("/me/quotations").rows }
    suspend fun quotation(id: Int) = signedIn { get<Quotation>("/me/quotations/$id") }
    suspend fun decide(id: Int, accept: Boolean) { signedIn { post<JsonObject>("/me/quotations/$id/decision", body("decision" to if (accept) "accepted" else "rejected")) } }
    suspend fun quotationPdf(id: Int) = signedIn { download("/me/quotations/$id/pdf") }
    suspend fun orders() = signedIn { get<Rows<Order>>("/me/orders").rows }
    suspend fun order(id: Int) = signedIn { get<Order>("/me/orders/$id") }
    suspend fun enquiries() = signedIn { get<Rows<Enquiry>>("/me/enquiries").rows }
    suspend fun tickets() = signedIn { get<Rows<Ticket>>("/me/tickets").rows }
    suspend fun ticket(id: Int) = signedIn { get<Ticket>("/me/tickets/$id") }
    suspend fun openTicket(subject: String, category: String, description: String) = signedIn { post<Ticket>("/me/tickets", body("subject" to subject, "category" to category, "description" to description)) }
    suspend fun reply(ticket: Int, text: String) { signedIn { post<JsonObject>("/me/tickets/$ticket/messages", body("body" to text)) } }
    suspend fun attach(ticket: Int, name: String, bytes: ByteArray) { if (bytes.size > MAX_FILE) throw ApiException(413, "This file is over 4 MB. Choose a smaller one."); signedIn { upload("/me/tickets/$ticket/files", name, bytes) } }
    suspend fun documents() = signedIn { get<Rows<Document>>("/me/documents").rows }
    suspend fun document(id: Int) = signedIn { download("/me/documents/$id") }
    suspend fun profile() = signedIn { get<Profile>("/me/profile") }
    suspend fun saveProfile(p: Profile) = signedIn { patch<Profile>("/me/profile", body("name" to p.name, "phone" to p.phone, "country" to p.country, "region" to p.region, "marketing_consent" to p.marketingConsent)) }

    /* ── Any account ───────────────────────────────────────────────────── */
    suspend fun notices() = signedIn { get<Notices>("/notifications") }
    suspend fun markRead() { signedIn { post<JsonObject>("/notifications/read") } }
    suspend fun changePassword(current: String, new: String) = signedIn { post<Message>("/auth/change-password", body("current" to current, "password" to new)).message }
    suspend fun devices() = signedIn { get<Rows<Device>>("/auth/sessions").rows }
    suspend fun signOutDevice(id: Int) = signedIn { delete("/auth/sessions/$id") }

    /* ── Staff. The server decides what each role may see or do. ───────── */
    private var meta: Pair<String?, Meta>? = null
    suspend fun meta(): Meta { val t = session?.token; meta?.let { if (it.first == t) return it.second }; return signedIn { get<Meta>("/meta") }.also { meta = t to it } }
    suspend fun dashboard() = signedIn { get<Dashboard>("/dashboard") }
    suspend fun records(key: String, search: String = "", filter: Map<String, String> = emptyMap(), page: Int = 1): Rows<Row> { val q = (filter + mapOf("q" to search, "page" to "$page", "size" to "30")).filterValues { it.isNotEmpty() }.entries.joinToString("&") { "${it.key}=${URLEncoder.encode(it.value, "UTF-8")}" }; return signedIn { get("/$key?$q") } }
    suspend fun record(key: String, id: Int) = signedIn { get<Row>("/$key/$id") }
    fun actions(row: Row): List<RecordAction> = row["_actions"]?.let { json.decodeFromJsonElement(serializer<List<RecordAction>>(), it) }.orEmpty()
    suspend fun act(key: String, id: Int, action: String, values: Map<String, String>) { signedIn { post<JsonObject>("/$key/$id/actions/$action", body(*values.toList().toTypedArray())) } }
    suspend fun update(key: String, id: Int, vararg values: Pair<String, Any?>) { signedIn { patch<JsonObject>("/$key/$id", body(*values)) } }
    suspend fun notes(key: String, id: Int) = signedIn { get<Rows<Row>>("/notes?entity=$key&entity_id=$id&size=50").rows }
    suspend fun addNote(key: String, id: Int, text: String) { signedIn { post<JsonObject>("/notes", body("entity" to key, "entity_id" to id, "body" to text)) } }
    suspend fun conversation(ticket: Int) = signedIn { get<Rows<Row>>("/ticket_messages?ticket_id=$ticket&size=100").rows }
    suspend fun answer(ticket: Int, text: String, internal: Boolean) { signedIn { post<JsonObject>("/ticket_messages", body("ticket_id" to ticket, "body" to text, "is_internal" to internal)) } }

    companion object { private const val SESSION = "session"; private const val OUTBOX = "outbox"; const val MAX_FILE = 4 * 1024 * 1024 }
}
