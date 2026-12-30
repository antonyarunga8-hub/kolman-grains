import KolmanCore
import PhotosUI
import QuickLook
import SwiftUI
import UniformTypeIdentifiers

/* Accounts and the customer area. */

struct SignInView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links; @State private var email = ""; @State private var password = ""; @State private var a = Action()
    var body: some View {
        FormPage(title: "Account") {
            Display("Sign in"); Text("Follow your enquiries, quotations, orders and support requests.").foregroundStyle(Color.inkSoft)
            Field("Email", $email, keyboard: .emailAddress, content: .username); Field("Password", $password, content: .password, secret: true)
            Submit("Sign in", a) { a.run { try await k.signIn(email: email, password: password); password = "" } }
            Button("Forgot your password?") { links.go(.forgot) }.frame(minHeight: 44); Button("Create an account") { links.go(.register) }.frame(minHeight: 44)
        }
    }
}
struct RegisterView: View {
    @Environment(Kolman.self) private var k; @Environment(\.dismiss) private var dismiss; @State private var name = ""; @State private var email = ""; @State private var phone = ""; @State private var a = Action(); @State private var sent: String?
    var body: some View {
        FormPage(title: "Create an account") {
            if let sent { Empty(title: "Check your email", text: "\(sent) Open the link to choose a password, then sign in here.", button: "Back to sign in") { dismiss() } } else {
                Field("Name", $name, error: a.fields["name"], content: .name); Field("Email", $email, error: a.fields["email"], keyboard: .emailAddress, content: .emailAddress); Field("Phone (optional)", $phone, keyboard: .phonePad, content: .telephoneNumber)
                Submit("Create account", a) { a.run { sent = try await k.register(name: name, email: email, phone: phone) } }
            }
        }
    }
}
struct ForgotView: View {
    @Environment(Kolman.self) private var k; @Environment(\.dismiss) private var dismiss; @State private var email = ""; @State private var a = Action(); @State private var sent: String?
    var body: some View { FormPage(title: "Reset your password") { if let sent { Empty(title: "Check your email", text: sent, button: "Back to sign in") { dismiss() } } else { Field("Email", $email, error: a.fields["email"], keyboard: .emailAddress, content: .emailAddress); Submit("Send link", a) { a.run { sent = try await k.forgot(email: email) } } } } }
}

struct AccountBar: ViewModifier { @Environment(Links.self) private var links; let title: String, unread: Int; func body(content: Content) -> some View { content.navigationTitle(title).navigationBarTitleDisplayMode(.inline).toolbar { ToolbarItemGroup(placement: .topBarTrailing) { Button { links.go(.notices) } label: { Image(systemName: unread == 0 ? "bell" : "bell.badge") }.accessibilityLabel(unread == 0 ? "Notices" : "Notices, \(unread) unread"); Button("Settings") { links.go(.settings) } } } } }
struct AccountView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links; @State private var unread = 0
    var body: some View {
        Loading(load: { let s = try await k.summary(); unread = try await k.notices().unread; return s }) { s, _ in
            Display("Hello, \(k.user?.name.components(separatedBy: " ").first ?? "")")
            if s.quotationsWaiting > 0 { Note(s.quotationsWaiting == 1 ? "A quotation is waiting for your answer." : "\(s.quotationsWaiting) quotations are waiting for your answer.") }
            VStack(spacing: 0) {
                Item(title: "Quotations", side: s.quotationsWaiting > 0 ? "\(s.quotationsWaiting) waiting" : "") { links.go(.quotations) }; Item(title: "Orders", side: s.openOrders > 0 ? "\(s.openOrders) open" : "") { links.go(.orders) }
                Item(title: "Support", side: s.openTickets > 0 ? "\(s.openTickets) open" : "") { links.go(.tickets) }; Item(title: "Enquiries", side: s.enquiries > 0 ? "\(s.enquiries)" : "") { links.go(.enquiries) }; Item(title: "Documents") { links.go(.documents) }
            }
            Button("Request a quotation") { links.go(.enquiry(interest: "", subject: "Request a quote", about: "")) }.buttonStyle(.accent)
        }.modifier(AccountBar(title: "Account", unread: unread))
    }
}
private func state(_ s: String) -> String { s == "sent" ? "waiting for you" : s }
struct QuotationsView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links
    var body: some View { Loading(load: { try await k.quotations() }) { rows, _ in
        if rows.isEmpty { Empty(title: "No quotations yet", text: "They appear here when we send you one.", button: "Request a quotation") { links.go(.enquiry(interest: "", subject: "Request a quote", about: "")) } }
        ForEach(rows) { q in Item(title: q.reference + (q.revision > 1 ? ", revision \(q.revision)" : ""), detail: q.validUntil == nil ? "" : "Valid until \(Show.day(q.validUntil))", side: Show.money(q.total, q.currency), status: state(q.status)) { links.go(.quotation(q.id)) } }
    }.navigationTitle("Quotations").navigationBarTitleDisplayMode(.inline) }
}
private struct Lines: View { let items: [Line], currency: String; var body: some View { H2("Items"); ForEach(items, id: \.self) { i in Item(title: i.description, detail: "\(Show.number(i.quantity)) \(i.unit.map { "\($0) " } ?? "")at \(Show.money(i.unitPrice, currency))", side: Show.money(i.quantity * i.unitPrice, currency)) } } }
struct QuotationView: View {
    @Environment(Kolman.self) private var k; let id: Int; @State private var a = Action(); @State private var ask: Bool?; @State private var file: URL?
    var body: some View {
        Loading(load: { try await k.quotation(id) }) { q, reload in
            Display(q.reference); HStack { Chip(state(q.status)); if q.revision > 1 { Chip("revision \(q.revision)") } }; H2(Show.money(q.total, q.currency)); if let e = a.error { Note(e, bad: true) }
            if q.status == "sent" { HStack { Button("Accept") { ask = true }.buttonStyle(.main); Button("Decline") { ask = false }.buttonStyle(.outline) }.disabled(a.busy)
                .alert(ask == true ? "Accept this quotation?" : "Decline this quotation?", isPresented: Binding(get: { ask != nil }, set: { if !$0 { ask = nil } }), presenting: ask) { yes in Button(yes ? "Accept" : "Decline") { a.run { try await k.decide(id, accept: yes); await reload() } }; Button("Cancel", role: .cancel) {} } message: { yes in Text(yes ? "\(q.reference) for \(Show.money(q.total, q.currency))." : "You can ask us for a new one at any time.") } }
            Facts([("Valid until", Show.day(q.validUntil)), ("Subtotal", Show.money(q.subtotal, q.currency)), ("Discount", q.discountPct > 0 ? "\(Show.number(q.discountPct))%" : nil), (q.taxLabel ?? "Tax", q.taxPct > 0 ? "\(Show.number(q.taxPct))%" : nil)])
            Lines(items: q.items ?? [], currency: q.currency); if let t = q.terms { H2("Terms"); Text(t) }
            Button("Open PDF") { a.run { file = try Files.keep("\(q.reference).pdf", try await k.quotationPDF(id)) } }.buttonStyle(.outline).disabled(a.busy)
        }.quickLookPreview($file).navigationTitle("Quotation").navigationBarTitleDisplayMode(.inline)
    }
}
struct OrdersView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links
    var body: some View { Loading(load: { try await k.orders() }) { rows, _ in if rows.isEmpty { Empty(title: "No orders yet", text: "An order starts when you accept a quotation.") }; ForEach(rows) { o in Item(title: o.reference, detail: o.expectedOn == nil ? "Placed \(Show.day(o.createdAt))" : "Expected \(Show.day(o.expectedOn))", side: Show.money(o.total, o.currency), status: o.status) { links.go(.order(o.id)) } } }.navigationTitle("Orders").navigationBarTitleDisplayMode(.inline) }
}
struct OrderView: View {
    @Environment(Kolman.self) private var k; let id: Int
    var body: some View { Loading(load: { try await k.order(id) }) { o, _ in
        Display(o.reference); Chip(o.status); Facts([("Total", Show.money(o.total, o.currency)), ("Placed", Show.day(o.createdAt)), ("Expected", Show.day(o.expectedOn)), ("Delivery address", o.deliveryAddress)]); Lines(items: o.items ?? [], currency: o.currency)
        if let s = o.shipments, !s.isEmpty { H2("Shipments"); ForEach(s, id: \.self) { x in Item(title: x.carrier ?? "Shipment", detail: [x.trackingReference.map { "Tracking \($0)" }, x.dispatchedOn.map { "Sent \(Show.day($0))" }, x.deliveredOn.map { "Delivered \(Show.day($0))" }].compactMap { $0 }.joined(separator: ". "), status: x.status) } }
    }.navigationTitle("Order").navigationBarTitleDisplayMode(.inline) }
}
struct EnquiriesView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links
    var body: some View { Loading(load: { try await k.enquiries() }) { rows, _ in if !k.outbox.isEmpty { OutboxView() }; if rows.isEmpty { Empty(title: "No enquiries yet", text: "Ask us anything about drying, testing, storing or monitoring grain.", button: "Send an enquiry") { links.go(.enquiry(interest: "", subject: "", about: "")) } }; ForEach(rows) { e in Item(title: [e.subject, e.interest].compactMap { $0 }.joined(separator: ": "), detail: "\(e.reference), \(Show.day(e.createdAt))\n\(e.message.prefix(140))", status: e.status) } }.navigationTitle("Enquiries").navigationBarTitleDisplayMode(.inline) }
}
struct DocumentsView: View {
    @Environment(Kolman.self) private var k; @State private var a = Action(); @State private var file: URL?
    var body: some View { Loading(load: { try await k.documents() }) { rows, _ in if rows.isEmpty { Empty(title: "No documents yet", text: "Files we share with you appear here.") }; if let e = a.error { Note(e, bad: true) }; ForEach(rows) { f in Item(title: f.name, detail: "\(Show.words(f.category)), \(Show.size(f.size)), \(Show.day(f.createdAt))") { a.run { file = try Files.keep(f.name, try await k.document(f.id)) } } } }.quickLookPreview($file).navigationTitle("Documents").navigationBarTitleDisplayMode(.inline) }
}
struct TicketsView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links
    var body: some View { Loading(load: { try await k.tickets() }) { rows, _ in Button("Ask for support") { links.go(.newTicket) }.buttonStyle(.accent); if rows.isEmpty { Empty(title: "No support requests", text: "Tell us if something is not working or you need help using it.") }; ForEach(rows) { t in Item(title: t.subject, detail: "\(t.reference), updated \(Show.day(t.updatedAt))", status: t.status) { links.go(.ticket(t.id)) } } }.navigationTitle("Support").navigationBarTitleDisplayMode(.inline) }
}
struct NewTicketView: View {
    @Environment(Kolman.self) private var k; @Environment(\.dismiss) private var dismiss; @State private var subject = ""; @State private var category = "other"; @State private var text = ""; @State private var a = Action()
    var body: some View { FormPage(title: "Ask for support") { Field("Subject", $subject, error: a.fields["subject"]); Choice("About", $category, pairs: Lists.ticketCategories.map { ($0, Show.words($0)) }); Field("What do you need help with?", $text, error: a.fields["description"], lines: 5); Text("You can add photos after sending.").foregroundStyle(Color.inkSoft); Submit("Send request", a) { a.run { _ = try await k.openTicket(subject: subject, category: category.isEmpty ? "other" : category, description: text); dismiss() } } } }
}
struct TicketView: View {
    @Environment(Kolman.self) private var k; let id: Int; @State private var reply = ""; @State private var send = Action(); @State private var files = Action(); @State private var photo: PhotosPickerItem?; @State private var choosing = false; @State private var file: URL?
    var body: some View {
        Loading(load: { try await k.ticket(id) }) { t, reload in
            Display(t.subject); HStack { Chip(t.status); Text(t.reference).foregroundStyle(Color.inkSoft) }
            Bubble(text: t.description, by: "You, \(Show.time(t.createdAt))", mine: true); ForEach(t.messages ?? []) { m in Bubble(text: m.body, by: "\(m.mine == true ? "You" : "Kolman Grains"), \(Show.time(m.createdAt))", mine: m.mine == true) }; if let r = t.resolution { H2("How it was solved"); Text(r) }
            if t.status == "closed" { Note("This request is closed. Open a new one if you need more help.") } else { Field("Your message", $reply, error: send.fields["body"], lines: 3); Submit("Send message", send) { send.run { try await k.reply(id, reply); reply = ""; await reload() } } }
            H2("Files"); if let e = files.error { Note(e, bad: true) }; ForEach(t.files ?? []) { f in Item(title: f.name, detail: Show.size(f.size)) { files.run { file = try Files.keep(f.name, try await k.document(f.id)) } } }
            if t.status != "closed" {
                PhotosPicker(files.busy ? "Uploading" : "Add a photo", selection: $photo, matching: .images).buttonStyle(.outline).disabled(files.busy).onChange(of: photo) { _, p in guard let p else { return }; photo = nil; files.run { guard let d = try await p.loadTransferable(type: Data.self), let small = Self.jpeg(d) else { throw CocoaError(.fileReadCorruptFile) }; try await k.attach(id, name: "photo.jpg", small); await reload() } }
                Button("Add a document") { choosing = true }.buttonStyle(.outline).disabled(files.busy).fileImporter(isPresented: $choosing, allowedContentTypes: [.pdf, .image]) { r in files.run { let u = try r.get(); let open = u.startAccessingSecurityScopedResource(); defer { if open { u.stopAccessingSecurityScopedResource() } }; try await k.attach(id, name: u.lastPathComponent, try Data(contentsOf: u)); await reload() } }
            }
        }.quickLookPreview($file).navigationTitle("Support request").navigationBarTitleDisplayMode(.inline)
    }
    /// The server accepts JPEG, not HEIC. Redrawing also removes the location stored in the photo.
    private static func jpeg(_ d: Data) -> Data? { guard let i = UIImage(data: d) else { return nil }; let s = min(1, 2000 / max(i.size.width, i.size.height)); let size = CGSize(width: i.size.width * s, height: i.size.height * s); let f = UIGraphicsImageRendererFormat(); f.scale = 1; return UIGraphicsImageRenderer(size: size, format: f).jpegData(withCompressionQuality: 0.8) { _ in i.draw(in: CGRect(origin: .zero, size: size)) } }
}
struct NoticesView: View {
    @Environment(Kolman.self) private var k; @Environment(Links.self) private var links; @State private var a = Action()
    var body: some View { Loading(load: { try await k.notices() }) { n, reload in if n.rows.isEmpty { Empty(title: "Nothing new", text: "News about your quotations, orders and support requests appears here.") } else if n.unread > 0 { Button("Mark all read") { a.run { try await k.markRead(); await reload() } }.buttonStyle(.outline) }; ForEach(n.rows) { x in Item(title: x.title, detail: [x.body, Show.time(x.createdAt)].compactMap { $0 }.joined(separator: "\n"), side: x.readAt == nil ? "New" : "", action: x.link.map { l in { links.open(l, customer: k.user?.isCustomer ?? true) } }) } }.navigationTitle("Notices").navigationBarTitleDisplayMode(.inline) }
}
struct SettingsView: View {
    @Environment(Kolman.self) private var k; @State private var alerts = Alerts.on; @State private var refused = false; @State private var a = Action()
    var body: some View {
        Loading(load: { try await (profile: k.user?.isCustomer == true ? k.profile() : nil, devices: k.devices()) }) { d, reload in
            Display(k.user?.name ?? ""); Text([k.user?.email, k.user?.isCustomer == true ? nil : k.user?.roleName].compactMap { $0 }.joined(separator: ", ")).foregroundStyle(Color.inkSoft); if let p = d.profile { ProfileForm(p: p) }
            Toggle(isOn: $alerts) { VStack(alignment: .leading) { Text("Alerts on this phone").font(.kgTitle); Text("Checks for news from time to time.").font(.kgSmall).foregroundStyle(Color.inkSoft) } }.onChange(of: alerts) { _, on in Task { if on, await !Alerts.ask() { alerts = false; refused = true } else { Alerts.on = on } } }
            if refused { Note("Allow notifications for Kolman Grains in the phone's settings.") }; PasswordForm()
            H2("Signed-in devices"); if let e = a.error { Note(e, bad: true) }; ForEach(d.devices) { x in Item(title: x.kind == "mobile" ? "Phone app" : "Web browser", detail: "Last used \(Show.time(x.lastSeenAt))", side: x.current ? "This phone" : "Sign out", action: x.current ? nil : { a.run { try await k.signOutDevice(x.id); await reload() } }) }
            Button("Sign out") { Alerts.on = false; Task { await k.signOut() } }.buttonStyle(.outline); Text("Version \(Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "")").font(.kgSmall).foregroundStyle(Color.inkSoft)
        }.navigationTitle("Settings").navigationBarTitleDisplayMode(.inline)
    }
}
private struct ProfileForm: View {
    @Environment(Kolman.self) private var k; @State var p: Profile; @State private var a = Action(); @State private var saved = false
    private func text(_ path: WritableKeyPath<Profile, String?>) -> Binding<String> { Binding(get: { p[keyPath: path] ?? "" }, set: { p[keyPath: path] = $0 }) }
    var body: some View { VStack(alignment: .leading, spacing: 14) { H2("Your details"); Field("Name", $p.name, error: a.fields["name"], content: .name); Field("Phone", text(\.phone), error: a.fields["phone"], keyboard: .phonePad, content: .telephoneNumber); Field("Country", text(\.country)); Field("Region", text(\.region)); Toggle(isOn: $p.marketingConsent) { VStack(alignment: .leading) { Text("News from Kolman Grains").font(.kgTitle); Text("Products and grain care, by email. You can change this at any time.").font(.kgSmall).foregroundStyle(Color.inkSoft) } }; if saved { Note("Saved.") }; Submit("Save details", a) { saved = false; a.run { p = try await k.save(p); saved = true } } } }
}
private struct PasswordForm: View {
    @Environment(Kolman.self) private var k; @State private var open = false; @State private var old = ""; @State private var new = ""; @State private var a = Action(); @State private var done: String?
    var body: some View { VStack(alignment: .leading, spacing: 14) { if let done { Note(done) }; if open { H2("Change password"); Field("Current password", $old, error: a.fields["current"], content: .password, secret: true); Field("New password", $new, error: a.fields["password"], hint: "At least 12 characters.", content: .newPassword, secret: true); Submit("Change password", a) { a.run { done = try await k.changePassword(current: old, new: new); old = ""; new = ""; open = false } } } else { Button("Change password") { open = true; done = nil }.buttonStyle(.outline) } } }
}
