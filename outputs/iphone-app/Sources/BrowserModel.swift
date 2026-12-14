import Foundation
import Combine
import WebKit

@MainActor
final class BrowserModel: NSObject, ObservableObject, WKNavigationDelegate {
    let webView: WKWebView
    @Published var pageStatus = "افتح رابط المنشور أو سجّل الدخول من صفحة المنصة الرسمية."

    override init() {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .default()
        webView = WKWebView(frame: .zero, configuration: configuration)
        super.init()
        webView.navigationDelegate = self
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.keyboardDismissMode = .onDrag
    }

    func open(_ url: URL) {
        pageStatus = "جارٍ فتح المنشور…"
        webView.load(URLRequest(url: url, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 30))
    }

    func extract(platform: Platform, completion: @escaping (Result<[String], Error>) -> Void) {
        guard let current = webView.url, platform.accepts(current) else {
            completion(.failure(ExtractorError.openPostFirst))
            return
        }
        pageStatus = "يجمع أسماء التعليقات الظاهرة، وقد يستغرق قليلًا…"
        webView.callAsyncJavaScript(
            ExtractionScripts.body(for: platform),
            arguments: [:],
            in: nil,
            in: .page
        ) { result in
            switch result {
            case .success(let value):
                let names = (value as? [String] ?? []).reduce(into: [String]()) { output, name in
                    guard !output.contains(where: { $0.caseInsensitiveCompare(name) == .orderedSame }) else { return }
                    output.append(name)
                }
                completion(.success(names))
            case .failure(let error):
                completion(.failure(error))
            }
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        pageStatus = "تم فتح الصفحة. أظهر التعليقات ثم اضغط استخراج."
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        pageStatus = "تعذّر فتح الصفحة. تحقق من الاتصال أو افتح رابطًا عامًا."
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        pageStatus = "تعذّر تحميل الصفحة. تحقق من الرابط والاتصال."
    }
}

enum ExtractorError: LocalizedError {
    case openPostFirst

    var errorDescription: String? {
        "افتح رابط منشور صحيحًا على المنصة المحددة أولًا."
    }
}

