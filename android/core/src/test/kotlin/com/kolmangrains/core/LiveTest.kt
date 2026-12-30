package com.kolmangrains.core

import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test

/** The client against the real platform server and database, with TEST DATA. Run with: node platform/test/mobile.mjs */
class LiveTest {
    private val url = System.getenv("KG_TEST_URL").orEmpty(); private val password = System.getenv("KG_TEST_PASSWORD").orEmpty()
    @Before fun needsServer() = assumeTrue(url.isNotEmpty())
    private fun app(store: Store = MemoryStore()) = Kolman(url, "live-test", store, MemoryStore())
    private fun refused(status: Int, block: suspend () -> Any?) = runBlocking { try { block(); fail("expected $status") } catch (e: ApiException) { assertEquals(e.message, status, e.status) } }

    @Test fun `public content`() = runBlocking {
        val k = app(); val ranges = k.ranges().value; assertEquals(4, ranges.size); assertTrue(ranges.all { it.items.isNotEmpty() && it.interest in INTERESTS })
        assertEquals(10, k.guides().value.size); assertEquals(10, k.saveGuides()); val g = k.guide("grain-moisture-guide").value; assertTrue(g.blocks.any { it.type == "step" }); assertTrue(g.sources.isNotEmpty())
        assertTrue("nothing unverified is listed", k.products().value.isEmpty())
    }
    @Test fun `an enquiry sent twice is stored once and shows in the account`() = runBlocking {
        val k = app(); k.signIn("test.customer@test.invalid", password); val before = k.enquiries().size
        val d = k.newDraft("TEST App", "test.customer@test.invalid", "", "", "Kenya", "Request a quote", "Grain drying", "TEST DATA from the mobile client"); val one = k.sendEnquiry(d) as Sent.Delivered; assertEquals(one, k.sendEnquiry(d)); assertEquals(before + 1, k.enquiries().size); assertTrue(k.enquiries().any { it.reference == one.reference })
    }
    @Test fun `customer journey`() = runBlocking {
        val k = app(); refused(401) { k.signIn("test.customer@test.invalid", "wrong") }; assertTrue(k.signIn("test.customer@test.invalid", password).isCustomer)
        val s = k.summary(); val waiting = k.quotations().first { it.status == "sent" }; assertTrue(s.quotationsWaiting >= 1); assertTrue(k.quotation(waiting.id).items.isNotEmpty()); assertEquals("%PDF", k.quotationPdf(waiting.id).decodeToString(0, 4))
        k.decide(waiting.id, true); assertEquals("accepted", k.quotation(waiting.id).status); refused(409) { k.decide(waiting.id, false) }
        assertTrue(k.order(k.orders().first().id).items.isNotEmpty()); k.documents().first().let { assertTrue(k.document(it.id).isNotEmpty()) }
        val t = k.openTicket("TEST from app", "fault", "TEST DATA"); k.reply(t.id, "TEST message"); k.attach(t.id, "p.png", java.util.Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="))
        k.ticket(t.id).let { assertEquals(1, it.messages.size); assertTrue(it.messages[0].mine); assertEquals(1, it.files.size) }; refused(422) { k.openTicket("", "fault", "x") }
        assertEquals("Kisumu", k.saveProfile(k.profile().copy(region = "Kisumu")).region); assertTrue(k.devices().any { it.current && it.kind == "mobile" }); k.notices(); k.markRead(); assertEquals(0, k.notices().unread)
        refused(403) { k.dashboard() }; refused(403) { k.records("leads") }; refused(404) { k.order(9999) }; assertNotNull("a refusal does not sign the person out", k.user.value)
    }
    @Test fun `a session ended on the server ends in the app`() = runBlocking {
        val store = MemoryStore(); val k = app(store); k.signIn("test.customer@test.invalid", password); val copy = app(MemoryStore().apply { map.putAll(store.map) }); k.signOut(); refused(401) { copy.summary() }; assertNull(copy.user.value)
    }
    @Test fun `staff journey`() = runBlocking {
        val k = app(); assertFalse(k.signIn("test.admin@test.invalid", password).isCustomer); assertTrue(k.dashboard().cards.isNotEmpty()); val meta = k.meta()
        for (key in meta.resources.keys) for (row in k.records(key).rows.take(1)) row.text("id")?.toInt()?.let { k.actions(k.record(key, it)) }
        val lead = k.records("leads", "Cooperative").rows.single(); val id = lead.text("id")!!.toInt(); val stages = k.records("pipeline_stages").rows
        k.update("leads", id, "stage_id" to stages.first { it.text("name") == "Qualification" }.text("id")!!.toInt(), "owner_id" to k.user.value!!.id); assertEquals("Qualification", k.record("leads", id).text("stage_id_label"))
        refused(422) { k.update("leads", id, "stage_id" to stages.first { it.text("kind") == "lost" }.text("id")!!.toInt()) }; k.addNote("leads", id, "TEST note from app"); assertEquals("TEST note from app", k.notes("leads", id).first().text("body"))
        val ticket = k.records("tickets", "sensor").rows.first().text("id")!!.toInt(); k.answer(ticket, "TEST internal", true); assertTrue(k.conversation(ticket).any { it.text("body") == "TEST internal" && it.text("is_internal") == "true" })
        val customer = app(); customer.signIn("test.customer@test.invalid", password); assertFalse(customer.ticket(ticket).messages.any { it.body == "TEST internal" })
        k.act("tickets", ticket, "resolve", mapOf("resolution" to "TEST fixed")); assertEquals("resolved", k.record("tickets", ticket).text("status")); val task = k.dashboard().work.first(); k.update("tasks", task.id, "status" to "done"); assertFalse(k.dashboard().work.any { it.id == task.id })
    }
}
