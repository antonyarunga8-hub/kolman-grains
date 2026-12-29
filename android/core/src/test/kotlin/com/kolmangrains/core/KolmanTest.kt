package com.kolmangrains.core

import com.sun.net.httpserver.HttpServer
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import java.net.InetSocketAddress
import java.time.ZoneId

class MemoryStore : Store { val map = mutableMapOf<String, String>(); override fun read(key: String) = map[key]; override fun write(key: String, value: String?) { if (value == null) map.remove(key) else map[key] = value } }

/** Answers from a script on a real local socket, so the HTTP client is exercised too. */
class KolmanTest {
    private val seen = mutableListOf<Triple<String, String, String>>(); private val auth = mutableListOf<String?>()
    private var answer: (String, String) -> Pair<Int, String> = { _, _ -> 200 to "{}" }
    private var server: HttpServer? = start(0); private val port = server!!.address.port
    private val secure = MemoryStore(); private val cache = MemoryStore()
    private fun start(port: Int) = HttpServer.create(InetSocketAddress("127.0.0.1", port), 0).apply { createContext("/") { x -> val b = x.requestBody.readBytes().decodeToString(); val p = x.requestURI.toString().removePrefix("/api/v1"); synchronized(seen) { seen += Triple(x.requestMethod, p, b); auth += x.requestHeaders.getFirst("Authorization") }; val (s, t) = answer(x.requestMethod, p); val out = t.encodeToByteArray(); x.sendResponseHeaders(s, out.size.toLong().coerceAtLeast(1)); x.responseBody.use { it.write(if (out.isEmpty()) byteArrayOf(32) else out) } }; start() }
    private fun stop() { server?.stop(0); server = null }
    @After fun close() = stop()
    private fun app() = Kolman("http://127.0.0.1:$port/", "test", secure, cache) { 1000 }
    private val user = """{"id":2,"name":"Test","email":"t@test.invalid","role":"customer","customer_id":1,"permissions":[],"something_new":1}"""
    private fun fail(status: Int, block: suspend () -> Unit): ApiException = runBlocking { try { block(); throw AssertionError("expected a failure") } catch (e: ApiException) { assertEquals(status, e.status); e } }
    private fun draft(k: Kolman) = k.newDraft("Test", "t@test.invalid", "", "", "Kenya", "Request a quote", "Grain drying", "Hello")

    @Test fun `sign-in is kept, sent and restored, and a 401 ends it`() = runBlocking {
        answer = { _, p -> if (p == "/auth/login") 200 to """{"token":"abc","user":$user}""" else 200 to """{"enquiries":1,"quotations_waiting":2,"open_orders":0,"open_tickets":0}""" }
        val k = app(); assertEquals("Test", k.signIn(" t@test.invalid ", "pw").name); assertTrue(seen[0].third.contains(""""client":"mobile"""")); assertNull(auth[0])
        assertEquals(2, k.summary().quotationsWaiting); assertEquals("Bearer abc", auth[1])
        val again = app(); assertEquals(2, again.user.value?.id)
        answer = { _, _ -> 401 to """{"error":{"message":"Please sign in."}}""" }
        fail(401) { again.summary() }; assertNull(again.user.value); assertNull(secure.read("session"))
    }
    @Test fun `signing out works with no connection`() = runBlocking { answer = { _, _ -> 200 to """{"token":"abc","user":$user}""" }; val k = app(); k.signIn("a", "b"); stop(); k.signOut(); assertNull(k.user.value); assertTrue(secure.map.isEmpty()) }
    @Test fun `field errors reach the form`() { answer = { _, _ -> 422 to """{"error":{"message":"Please check the highlighted fields.","fields":{"email":"Bad address"}}}""" }; val e = fail(422) { app().register("n", "x", "") }; assertEquals("Bad address", e.fields["email"]) }
    @Test fun `an answer that is not JSON is explained`() { answer = { _, _ -> 502 to "<html>" }; assertTrue(fail(502) { app().summary() }.message!!.startsWith("Something went wrong")); answer = { _, _ -> 200 to "<html>" }; fail(500) { app().summary() } }
    @Test fun `guides stay readable offline, and are not kept once removed`() = runBlocking {
        answer = { _, _ -> 200 to """{"rows":[{"slug":"a","title":"A","summary":"s"}]}""" }; val k = app(); assertFalse(k.guides().stale)
        answer = { _, _ -> 503 to "" }; val old = k.guides(); assertTrue(old.stale); assertEquals(1000, old.savedAt); assertEquals("A", old.value[0].title)
        answer = { _, _ -> 404 to """{"error":{"message":"Guide not found."}}""" }; fail(404) { k.guides() }; stop(); assertTrue(k.guides().stale); fail(0) { k.guide("never-opened") }; Unit
    }
    @Test fun `an offline enquiry waits, survives a restart and is sent once with the same id`() = runBlocking {
        val k = app(); val d = draft(k); stop(); assertEquals(Sent.Queued, k.sendEnquiry(d)); assertEquals(Sent.Queued, k.sendEnquiry(d)); assertEquals(1, k.waiting.value); assertFalse(k.flush())
        val again = app(); assertEquals(1, again.waiting.value); answer = { _, _ -> 201 to """{"reference":"ENQ-1"}""" }; server = start(port); seen.clear()
        assertTrue(again.flush()); assertTrue(again.flush()); assertEquals(1, seen.size); assertTrue(seen[0].third.contains(d.clientId)); assertEquals(0, again.waiting.value); assertNull(secure.read("outbox"))
    }
    @Test fun `a refused enquiry is reported and not queued`() { val k = app(); answer = { _, _ -> 422 to """{"error":{"message":"No"}}""" }; fail(422) { k.sendEnquiry(draft(k)) }; assertEquals(0, k.waiting.value) }
    @Test fun `a queued enquiry the server refuses is kept for the person to see`() = runBlocking { val k = app(); answer = { _, _ -> 500 to "" }; k.sendEnquiry(draft(k)); answer = { _, _ -> 422 to "" }; assertFalse(k.flush()); assertEquals(1, k.waiting.value); k.discard(k.outbox()[0].clientId); assertEquals(0, k.waiting.value) }
    @Test fun `customer records are never written to the phone`() = runBlocking { answer = { _, p -> if (p == "/auth/login") 200 to """{"token":"abc","user":$user}""" else 200 to """{"rows":[{"id":1,"reference":"QUO-1","currency":"KES","status":"sent","total":4000}]}""" }; val k = app(); k.signIn("a", "b"); k.quotations(); assertTrue(cache.map.isEmpty()); assertEquals(setOf("session"), secure.map.keys) }
    @Test fun `files over the limit are stopped before sending`() { fail(413) { app().attach(1, "x.png", ByteArray(Kolman.MAX_FILE + 1)) }; assertTrue(seen.isEmpty()) }
    @Test fun `search text is encoded`() = runBlocking { answer = { _, _ -> 200 to """{"rows":[]}""" }; app().records("leads", "a&b=c d", mapOf("stage_id" to "1")); assertEquals("/leads?stage_id=1&q=a%26b%3Dc+d&page=1&size=30", seen[0].second) }
    @Test fun `text helpers`() {
        assertEquals("KES 1,234.50", money(1234.5, "KES")); assertEquals("18 Jan 2027", day("2027-01-18")); assertEquals("", day(null)); assertEquals("30 Dec 2026", day("2026-12-29T21:07:00+00:00", ZoneId.of("Africa/Nairobi"))); assertEquals("29 Dec 2026, 21:22", time("2026-12-29T18:22:47.94+00:00", ZoneId.of("Africa/Nairobi")))
        assertEquals("Pending approval", words("pending_approval")); assertEquals("Next follow-up", label("next_follow_up_on")); assertEquals("1 KB", size(70)); assertEquals("2.5 MB", size(2621440))
        val k = app(); assertEquals(setOf("name", "email", "message"), Check.enquiry(k.newDraft(" ", "x@y", "", "", "", "", "", "")).keys); assertTrue(Check.enquiry(draft(k)).isEmpty())
    }
}
