import SwiftUI
import UIKit

struct ContentView: View {
    @StateObject private var browser = BrowserModel()
    @State private var platform: Platform = .instagram
    @State private var postURL = ""
    @State private var names: [String] = []
    @State private var isExtracting = false
    @State private var message = "افتح منشورًا، وأظهر التعليقات، ثم اضغط استخراج."

    var body: some View {
        VStack(spacing: 10) {
            header
            Picker("المنصة", selection: $platform) {
                ForEach(Platform.allCases) { item in
                    Text(item.rawValue).tag(item)
                }
            }
            .pickerStyle(.segmented)

            HStack(spacing: 8) {
                TextField("رابط المنشور", text: $postURL)
                    .keyboardType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .textFieldStyle(.roundedBorder)
                    .lineLimit(1)
                    .onSubmit(openPost)
                Button(action: openPost) {
                    Label("فتح", systemImage: "arrow.up.right.square")
                        .labelStyle(.iconOnly)
                        .frame(width: 42, height: 40)
                }
                .buttonStyle(.borderedProminent)
                .tint(Color(red: 0.65, green: 0.48, blue: 0.91))
                .accessibilityLabel("فتح المنشور")
            }

            WebPageView(model: browser)
                .clipShape(RoundedRectangle(cornerRadius: 14))
                .overlay(RoundedRectangle(cornerRadius: 14).stroke(.white.opacity(0.12)))
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .accessibilityLabel("صفحة Instagram أو TikTok")

            HStack(spacing: 9) {
                Button(action: extractNames) {
                    HStack {
                        if isExtracting { ProgressView().tint(.black) }
                        Text(isExtracting ? "جارٍ الاستخراج…" : "استخراج الأسماء")
                        Spacer()
                        Image(systemName: "person.crop.circle.badge.checkmark")
                    }
                    .padding(.horizontal, 14)
                    .frame(height: 44)
                }
                .buttonStyle(.borderedProminent)
                .tint(Color(red: 0.76, green: 0.65, blue: 0.98))
                .foregroundStyle(.black)
                .disabled(isExtracting)

                Button(action: copyNames) {
                    Image(systemName: "doc.on.doc")
                        .frame(width: 48, height: 44)
                }
                .buttonStyle(.bordered)
                .disabled(names.isEmpty)
                .accessibilityLabel("نسخ الأسماء")
            }

            HStack {
                Text(message)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .lineLimit(2)
                Spacer(minLength: 4)
                Text("\(names.count)")
                    .font(.caption.monospacedDigit().bold())
                    .padding(.horizontal, 9)
                    .padding(.vertical, 5)
                    .background(.white.opacity(0.09), in: Capsule())
            }

            if !names.isEmpty {
                ScrollView {
                    LazyVStack(spacing: 0) {
                        ForEach(Array(names.enumerated()), id: \.offset) { index, name in
                            HStack {
                                Text("@\(name)")
                                    .font(.system(.body, design: .monospaced))
                                Spacer()
                                Text("\(index + 1)")
                                    .font(.caption.monospacedDigit())
                                    .foregroundStyle(.tertiary)
                            }
                            .padding(.vertical, 8)
                            .padding(.horizontal, 10)
                            if index < names.count - 1 { Divider().opacity(0.4) }
                        }
                    }
                }
                .frame(maxHeight: 140)
                .background(.white.opacity(0.04), in: RoundedRectangle(cornerRadius: 10))
            }

            Text("تتم القراءة داخل التطبيق من التعليقات المحمّلة في الصفحة. لن تُرسل الأسماء إلى خادم الأداة.")
                .font(.system(size: 10))
                .foregroundStyle(.tertiary)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.horizontal, 14)
        .padding(.top, 8)
        .padding(.bottom, 6)
        .background(Color(red: 0.07, green: 0.07, blue: 0.09).ignoresSafeArea())
        .preferredColorScheme(.dark)
    }

    private var header: some View {
        HStack(spacing: 10) {
            Text("@")
                .font(.system(size: 21, weight: .bold, design: .rounded))
                .foregroundStyle(Color(red: 0.78, green: 0.65, blue: 1))
                .frame(width: 38, height: 38)
                .background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 11))
            VStack(alignment: .leading, spacing: 1) {
                Text("جامع اليوزرات").font(.headline)
                Text("Instagram · TikTok").font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func openPost() {
        var value = postURL.trimmingCharacters(in: .whitespacesAndNewlines)
        if !value.lowercased().hasPrefix("https://") && !value.lowercased().hasPrefix("http://") {
            value = "https://" + value
        }
        guard let url = URL(string: value), platform.accepts(url) else {
            message = platform == .instagram
                ? "أدخل رابط منشور Instagram صحيحًا."
                : "أدخل رابط فيديو TikTok صحيحًا."
            return
        }
        postURL = url.absoluteString
        names = []
        message = "جارٍ فتح المنشور. سجّل الدخول في صفحة المنصة إذا طلبت ذلك، ثم افتح التعليقات."
        browser.open(url)
    }

    private func extractNames() {
        isExtracting = true
        message = "يجمع أسماء التعليقات الظاهرة ويرتب الأحدث أولًا عند توفر الوقت…"
        browser.extract(platform: platform) { result in
            DispatchQueue.main.async {
                isExtracting = false
                switch result {
                case .success(let found):
                    names = found
                    message = found.isEmpty
                        ? "لم تظهر أسماء تعليقات. تأكد من تحميل التعليقات ثم أعد المحاولة."
                        : "تم استخراج \(found.count) اسمًا. الأحدث أولًا متى ظهر وقت التعليق."
                case .failure(let error):
                    message = error.localizedDescription
                }
            }
        }
    }

    private func copyNames() {
        guard !names.isEmpty else { return }
        UIPasteboard.general.string = names.map { "@\($0)" }.joined(separator: "\n")
        message = "تم نسخ \(names.count) اسمًا مع @."
    }
}

