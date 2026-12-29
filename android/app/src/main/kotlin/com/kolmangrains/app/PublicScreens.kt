package com.kolmangrains.app

import android.net.Uri
import androidx.compose.material3.FilterChip
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.kolmangrains.core.*

/* Screens anyone can use. */

@Composable fun HomeScreen(nav: Nav) {
    val m = loadModel("home") { nav.k.ranges() to nav.k.guides() }; val waiting by nav.k.waiting.collectAsStateWithLifecycle()
    Loading(m) { (ranges, guides) ->
        item { Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) { Text("KG", Modifier.background(Green, MaterialTheme.shapes.small).padding(horizontal = 9.dp, vertical = 9.dp), color = androidx.compose.ui.graphics.Color.White, style = MaterialTheme.typography.headlineSmall); Column { Text("KOLMAN", style = MaterialTheme.typography.titleSmall); Text("GRAINS", color = OrangeInk, style = MaterialTheme.typography.titleSmall) } } }
        saved(ranges)
        if (waiting > 0) item { OutboxNote(nav) }
        item { Text("Good grain, months after harvest", style = MaterialTheme.typography.headlineLarge); Text("Drying, testing, storage and monitoring, matched to your crop and your site.", Modifier.padding(top = 8.dp), color = InkSoft) }
        item { Accent("Send an enquiry", Modifier.fillMaxWidth()) { nav.to("enquiry") } }
        item { H2("What do you need to do?") }
        items(ranges.value, { it.slug }) { r -> RangeRow(nav, r) }
        item { H2("Grain guides") }
        items(guides.value.take(3), { it.slug }) { g -> Item(g.title, g.label) { nav.to("guide/${g.slug}") } }
        item { TextButton({ nav.tab("guides") }) { Text("All guides") } }
    }
}
@Composable private fun RangeRow(nav: Nav, r: ProductRange) = Column(Modifier.fillMaxWidth().clickable(role = Role.Button) { nav.to("range/${r.slug}") }, Arrangement.spacedBy(8.dp)) { Picture(r.image?.url, null); Text(r.interest, style = MaterialTheme.typography.titleLarge); Text(r.summary, color = InkSoft, style = MaterialTheme.typography.bodyMedium) }
@Composable fun OutboxNote(nav: Nav) {
    val waiting by nav.k.waiting.collectAsStateWithLifecycle(); val drafts = remember(waiting) { nav.k.outbox() }; val a = action("outbox") { }
    Panel { Text(if (waiting == 1) "1 enquiry is waiting to be sent" else "$waiting enquiries are waiting to be sent", style = MaterialTheme.typography.titleMedium); Text("It goes as soon as this phone has a connection.", color = InkSoft); a.error?.let { Note(it, true) }
        for (d in drafts) Row(verticalAlignment = Alignment.CenterVertically) { Text(d.message.take(60), Modifier.weight(1f), style = MaterialTheme.typography.bodySmall); TextButton({ nav.k.discard(d.clientId) }) { Text("Delete") } }
        Secondary(if (a.busy) "Sending" else "Send now", enabled = !a.busy) { a.run { if (!nav.k.flush()) throw ApiException(0, "Not sent yet. Check your connection. If you are online, check the email address and write it again.") } } }
}

@Composable fun ProductsScreen(nav: Nav) = Column {
    Top("Products", null); val m = loadModel("products") { nav.k.ranges() to nav.k.products() }
    Loading(m) { (ranges, products) ->
        saved(ranges)
        if (products.value.isNotEmpty()) { item { H2("Available now") }; items(products.value, { "p${it.id}" }) { p -> Item(p.name, listOfNotNull(p.category, p.summary).joinToString(". "), p.price?.let { money(it, p.currency ?: "") }.orEmpty()) { nav.to("product/${p.slug}") } }; item { H2("Our ranges") } }
        items(ranges.value, { it.slug }) { r -> RangeRow(nav, r) }
    }
}
@Composable fun RangeScreen(nav: Nav, slug: String) = Column {
    val m = loadModel("range-$slug") { nav.k.ranges().let { l -> Loaded(l.value.firstOrNull { it.slug == slug } ?: throw ApiException(404, "This range is no longer listed."), l.savedAt, l.stale) } }
    Top((m.state as? Load.Ready)?.value?.value?.interest ?: "Products", nav.back)
    Loading(m) { l -> val r = l.value
        saved(l); item { Text(r.title, style = MaterialTheme.typography.headlineLarge); Text(r.summary, Modifier.padding(top = 8.dp), color = InkSoft) }
        items(r.items, { it.id }) { x -> Column(Modifier.padding(top = 10.dp), Arrangement.spacedBy(10.dp)) { x.image?.let { i -> Picture(i.url, i.alt); x.caption?.let { Text(it, color = InkSoft, style = MaterialTheme.typography.bodySmall) } }; H2(x.name); Text(x.summary); Facts(x.facts.map { it.name to it.value }); Secondary("Ask about this") { nav.to("enquiry?interest=${Uri.encode(r.interest)}&subject=${Uri.encode("Request a quote")}&about=${Uri.encode(x.name)}") } } }
    }
}
@Composable fun ProductScreen(nav: Nav, slug: String) = Column {
    val context = LocalContext.current; val m = loadModel("product-$slug") { nav.k.products().let { l -> Loaded(l.value.firstOrNull { it.slug == slug } ?: throw ApiException(404, "This product is no longer listed."), l.savedAt, l.stale) } }
    Top("Product", nav.back)
    Loading(m) { l -> val p = l.value; val pictures = p.files.filter { it.mime.startsWith("image/") }; val papers = p.files - pictures.toSet()
        saved(l); items(pictures, { it.id }) { Picture(it.url, it.alt) }
        item { Text(p.name, style = MaterialTheme.typography.headlineLarge); p.summary?.let { Text(it, Modifier.padding(top = 8.dp), color = InkSoft) } }
        p.price?.let { item { Text(money(it, p.currency ?: ""), style = MaterialTheme.typography.headlineSmall) } }
        item { Accent("Request a quote", Modifier.fillMaxWidth()) { nav.to("enquiry?interest=${Uri.encode(p.category)}&subject=${Uri.encode("Request a quote")}&about=${Uri.encode(p.name)}") } }
        p.description?.let { d -> items(d.split(Regex("\n{2,}"))) { Text(it.trim().trimStart('#', ' ')) } }
        item { Facts(listOf("Availability" to p.availability?.let(::words), "Lead time" to p.leadTime, "Warranty" to p.warranty, "Made in" to p.origin)) }
        if (p.specifications.isNotEmpty()) item { H2("Specifications"); Facts(p.specifications.map { it.name to listOfNotNull(it.value, it.unit).joinToString(" ") }) }
        if (papers.isNotEmpty()) { item { H2("Documents") }; items(papers, { it.id }) { f -> Item(f.name) { openWeb(context, nav.k.api.base + f.url) } } }
    }
}

@Composable fun GuidesScreen(nav: Nav) = Column {
    Top("Guides", null); val context = LocalContext.current; val m = loadModel("guides") { nav.k.guides() }; var topic by rememberSaveable { mutableStateOf("") }; val a = action("guides") { toast(context, "$it guides saved for reading offline.") }
    Loading(m) { l ->
        saved(l); val topics = l.value.mapNotNull { it.label.split(" · ").getOrNull(1) }.distinct().sorted()
        item { Row(Modifier.horizontalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) { FilterChip(topic.isEmpty(), { topic = "" }, { Text("All") }); for (t in topics) FilterChip(topic == t, { topic = t }, { Text(t) }) } }
        items(l.value.filter { topic.isEmpty() || topic in it.label }, { it.slug }) { g -> Item(g.title, "${g.label}\n${g.summary}") { nav.to("guide/${g.slug}") } }
        item { Column(Modifier.padding(top = 10.dp), Arrangement.spacedBy(10.dp)) { a.error?.let { Note(it, true) }; Secondary(if (a.busy) "Saving" else "Save all for offline", enabled = !a.busy) { a.run { nav.k.saveGuides() } } } }
    }
}
@Composable fun GuideScreen(nav: Nav, slug: String) = Column {
    val context = LocalContext.current; val m = loadModel("guide-$slug") { nav.k.guide(slug) }; Top("Guide", nav.back)
    Loading(m) { l -> val g = l.value
        saved(l); item { Text(g.label, color = OrangeInk, style = MaterialTheme.typography.labelMedium); Text(g.title, Modifier.padding(vertical = 6.dp), style = MaterialTheme.typography.headlineLarge); Text(g.summary, color = InkSoft) }
        g.image?.let { item { Picture(it.url, it.alt) } }
        var step = 0; val numbered = g.blocks.map { b -> step = if (b.type == "step") step + 1 else 0; b to step }
        items(numbered) { (b, n) -> when (b.type) {
            "heading" -> H2(b.text); "subheading" -> Text(b.text, style = MaterialTheme.typography.titleLarge); "note" -> Note(b.text); "caption" -> Text(b.text, color = InkSoft, style = MaterialTheme.typography.bodySmall)
            "step", "item" -> Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) { Text(if (b.type == "step") "$n" else "•", color = OrangeInk, style = MaterialTheme.typography.titleMedium); Text(b.text) }
            "table" -> GuideTable(b); else -> Text(b.text)
        } }
        if (g.sources.isNotEmpty()) { item { H2("Sources") }; items(g.sources) { s -> if (s.url != null) Item(s.title) { openWeb(context, s.url!!) } else Item(s.title) } }
        item { Accent("Ask a technical question", Modifier.fillMaxWidth()) { nav.to("enquiry?subject=${Uri.encode("Technical advice")}&about=${Uri.encode(g.title)}") } }
    }
}
/* A wide table is unreadable on a phone, so each row becomes a small list. */
@Composable private fun GuideTable(b: Block) = Column(verticalArrangement = Arrangement.spacedBy(12.dp)) { val head = if (b.header) b.rows.firstOrNull() else null; for (r in if (head != null) b.rows.drop(1) else b.rows) Panel { if (head != null) { Text(r.first(), style = MaterialTheme.typography.titleMedium); Facts(r.drop(1).mapIndexed { i, v -> (head.getOrNull(i + 1) ?: "") to v }) } else Text(r.joinToString(": ")) } }

@Composable fun EnquiryScreen(nav: Nav, interest0: String, subject0: String, about: String) = Column {
    val me by nav.k.user.collectAsStateWithLifecycle(); var name by text(me?.name.orEmpty()); var email by text(me?.email.orEmpty()); var phone by text(); var org by text(); var country by text(); var subject by text(subject0); var interest by text(interest0.takeIf { it in INTERESTS }.orEmpty()); var message by text(if (about.isEmpty()) "" else "About: $about\n\n"); var sent by rememberSaveable { mutableStateOf<String?>(null) }
    val m = action("enquiry") { sent = (it as? Sent.Delivered)?.reference ?: "" }; Top("Send an enquiry", nav.back)
    Column(Modifier.fillMaxSize().imePadding().verticalScroll(rememberScrollState()).padding(Edge), Arrangement.spacedBy(12.dp)) {
        sent?.let { ref -> if (ref.isEmpty()) Empty("Saved on this phone", "There is no connection to Kolman Grains right now. Your enquiry is stored safely and goes as soon as there is one.", "Done", nav.back) else Empty("Enquiry received", "Your reference is $ref. We will answer by email.", "Done", nav.back); return@Column }
        Text("Tell us your crop, how much you handle and what the site is like. The more we know, the better our answer.", color = InkSoft)
        Choice("What is this about?", subject, SUBJECTS.map { it to it }) { subject = it }; Choice("Which range?", interest, INTERESTS.map { it to it }) { interest = it }
        Field("Message", message, { message = it }, m.fields["message"], lines = 5); Field("Name", name, { name = it }, m.fields["name"]); Field("Email", email, { email = it }, m.fields["email"], type = KeyboardType.Email); Field("Phone (optional)", phone, { phone = it }, m.fields["phone"], type = KeyboardType.Phone)
        Choice("You are a (optional)", org, ORGANISATIONS.map { it to it }) { org = it }; Field("Country (optional)", country, { country = it }, m.fields["country"])
        Text("We use these details to answer your enquiry.", color = InkSoft, style = MaterialTheme.typography.bodySmall)
        Submit("Send enquiry", m) { val d = nav.k.newDraft(name, email, phone, org, country, subject, interest, message); val wrong = Check.enquiry(d); m.run { if (wrong.isNotEmpty()) throw ApiException(422, "Please check the highlighted fields.", wrong); nav.k.sendEnquiry(d) } }
    }
}
