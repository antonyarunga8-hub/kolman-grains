import BackgroundTasks
import KolmanCore
import Network
import SwiftUI
import UserNotifications

@main struct KolmanGrainsApp: App {
    @State private var kolman: Kolman
    @State private var link = Links()
    @Environment(\.scenePhase) private var phase
    static let refresh = "com.kolmangrains.app.refresh"

    init() {
        let info = Bundle.main.object(forInfoDictionaryKey: "KolmanServer") as? String ?? ""
        #if DEBUG
        let address = ProcessInfo.processInfo.environment["KOLMAN_SERVER"] ?? info       // set by the UI tests
        #else
        let address = info
        #endif
        let folder = URL.applicationSupportDirectory.appending(path: "library")
        _kolman = State(initialValue: Kolman(server: URL(string: address) ?? URL(string: "https://kolmangrains.netlify.app")!, secure: KeychainStore(service: Bundle.main.bundleIdentifier ?? "com.kolmangrains.app"), cache: FileStore(folder: folder)))
        try? FileManager.default.removeItem(at: Files.folder)                            // documents opened last time
    }
    var body: some Scene {
        WindowGroup { Shell().environment(kolman).environment(link).tint(.brand).preferredColorScheme(.light).font(.kgBody).task { await kolman.refreshUser() }.task { await watchConnection() } }
            .onChange(of: phase) { _, now in if now == .active { Task { await kolman.flush() } } else if now == .background { Alerts.schedule() } }
            .backgroundTask(.appRefresh(Self.refresh)) { await Alerts.check(kolman) }
    }
    /// Sends waiting enquiries as soon as the phone is online again.
    private func watchConnection() async {
        let monitor = NWPathMonitor()
        let changes = AsyncStream<Bool> { c in
            monitor.pathUpdateHandler = { c.yield($0.status == .satisfied) }
            c.onTermination = { _ in monitor.cancel() }
            monitor.start(queue: .global(qos: .utility))
        }
        for await online in changes where online { await kolman.flush() }
    }
}

/// Looks for new notices in the background when the person has turned alerts on. iOS decides how often. There is no push service.
enum Alerts {
    static var on: Bool { get { UserDefaults.standard.bool(forKey: "alerts") } set { UserDefaults.standard.set(newValue, forKey: "alerts"); if newValue { schedule() } else { BGTaskScheduler.shared.cancelAllTaskRequests() } } }
    static func ask() async -> Bool { (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false }
    static func schedule() { guard on else { return }; let r = BGAppRefreshTaskRequest(identifier: KolmanGrainsApp.refresh); r.earliestBeginDate = Date(timeIntervalSinceNow: 3600); try? BGTaskScheduler.shared.submit(r) }
    @MainActor static func check(_ k: Kolman) async {
        schedule(); await k.flush(); guard k.user != nil, let news = try? await k.notices() else { return }
        let last = UserDefaults.standard.integer(forKey: "last_notice"); let fresh = news.rows.filter { $0.id > last && $0.readAt == nil }
        if let top = news.rows.map(\.id).max() { UserDefaults.standard.set(top, forKey: "last_notice") }
        guard let first = fresh.first else { return }
        let c = UNMutableNotificationContent(); c.title = "Kolman Grains"; c.body = fresh.count == 1 ? first.title : "\(fresh.count) new updates"; c.sound = .default
        try? await UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "notices", content: c, trigger: nil))
    }
}

/// Where the app can go. Values are pushed on the current tab's own stack.
enum Route: Hashable { case range(String), product(String), guide(String), enquiry(interest: String, subject: String, about: String), register, forgot, quotations, quotation(Int), orders, order(Int), tickets, ticket(Int), newTicket, enquiries, documents, notices, settings, records(String, [String: String]), record(String, Int) }
enum Place: Hashable { case home, products, guides, account }
@MainActor @Observable final class Links {
    var tab = Place.home, home = NavigationPath(), products = NavigationPath(), guides = NavigationPath(), account = NavigationPath()
    func go(_ r: Route) { switch tab { case .home: home.append(r); case .products: products.append(r); case .guides: guides.append(r); case .account: account.append(r) } }
    /// Forgets every open screen, so nothing of one person's is left for the next.
    func reset() { home = .init(); products = .init(); guides = .init(); account = .init() }
    /// Links in notices and on the dashboard use the website's paths, such as tickets/4 or leads?owner_id=null.
    func open(_ link: String, customer: Bool) {
        let c = URLComponents(string: link); let parts = (c?.path ?? "").split(separator: "/").map(String.init); guard let key = parts.first else { return }; let id = parts.count > 1 ? Int(parts[1]) : nil
        if customer { switch (key, id) { case ("quotations", let i?): go(.quotation(i)); case ("orders", let i?): go(.order(i)); case ("tickets", let i?): go(.ticket(i)); case ("quotations", _): go(.quotations); case ("orders", _): go(.orders); case ("tickets", _): go(.tickets); case ("documents", _): go(.documents); default: go(.enquiries) } }
        else if let id { go(.record(key, id)) } else { go(.records(key == "calendar" ? "calendar_entries" : key, Dictionary((c?.queryItems ?? []).map { ($0.name, $0.value ?? "") }) { a, _ in a })) }
    }
}
struct Shell: View {
    @Environment(Kolman.self) private var k
    @Environment(Links.self) private var links
    var body: some View {
        @Bindable var l = links; let staff = k.user.map { !$0.isCustomer } ?? false
        TabView(selection: $l.tab) {
            NavigationStack(path: $l.home) { HomeView().routes() }.tabItem { Label("Home", systemImage: "house") }.tag(Place.home)
            NavigationStack(path: $l.products) { ProductsView().routes() }.tabItem { Label("Products", systemImage: "shippingbox") }.tag(Place.products)
            NavigationStack(path: $l.guides) { GuidesView().routes() }.tabItem { Label("Guides", systemImage: "book") }.tag(Place.guides)
            NavigationStack(path: $l.account) { Group { if k.user == nil { SignInView() } else if staff { WorkView() } else { AccountView() } }.routes() }.tabItem { Label(staff ? "Work" : "Account", systemImage: staff ? "briefcase" : "person") }.tag(Place.account)
        }.onChange(of: k.user?.id) { links.reset() }
    }
}
private extension View {
    func routes() -> some View {
        navigationDestination(for: Route.self) { r in
            switch r {
            case .range(let s): RangeView(slug: s)
            case .product(let s): ProductView(slug: s)
            case .guide(let s): GuideView(slug: s)
            case .enquiry(let i, let s, let a): EnquiryView(interest: i, subject: s, about: a)
            case .register: RegisterView()
            case .forgot: ForgotView()
            case .quotations: QuotationsView()
            case .quotation(let i): QuotationView(id: i)
            case .orders: OrdersView()
            case .order(let i): OrderView(id: i)
            case .tickets: TicketsView()
            case .ticket(let i): TicketView(id: i)
            case .newTicket: NewTicketView()
            case .enquiries: EnquiriesView()
            case .documents: DocumentsView()
            case .notices: NoticesView()
            case .settings: SettingsView()
            case .records(let key, let f): RecordsView(key: key, filter: f)
            case .record(let key, let i): RecordView(key: key, id: i)
            }
        }
    }
}
