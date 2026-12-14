import Foundation

enum Platform: String, CaseIterable, Identifiable {
    case instagram = "Instagram"
    case tiktok = "TikTok"

    var id: String { rawValue }

    func accepts(_ url: URL) -> Bool {
        guard url.scheme?.lowercased() == "https",
              let host = url.host?.lowercased() else { return false }
        let isPlatformHost = self == .instagram
            ? (host == "instagram.com" || host.hasSuffix(".instagram.com"))
            : (host == "tiktok.com" || host.hasSuffix(".tiktok.com"))
        guard isPlatformHost else { return false }
        let path = url.path
        if self == .instagram {
            return path.range(of: #"^/(p|reel|reels)/[^/]+"#, options: .regularExpression) != nil
        }
        return path.range(of: #"^/@[^/]+/video/\d+"#, options: .regularExpression) != nil
    }

    var startURL: URL {
        URL(string: self == .instagram ? "https://www.instagram.com/" : "https://www.tiktok.com/")!
    }
}

