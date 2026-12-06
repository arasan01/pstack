(() => {
  const file = (id, name, kind, groups, target, text = '') => ({ id, name, kind, groups, target, text: text.trimEnd() });
  const files = Object.fromEntries([
    file('project', 'Harbor', 'project', [], null),
    file('app', 'HarborApp.swift', 'swift', ['Harbor'], 'app', `import SwiftUI

@main
struct HarborApp: App {
    @State private var store = SavedWalkStore.live

    var body: some Scene {
        WindowGroup {
            SavedWalksView(store: store)
        }
    }
}`),
    file('saved-walks', 'SavedWalksView.swift', 'swift', ['Harbor', 'Saved Walks'], 'app', `//
//  SavedWalksView.swift
//  Harbor
//

import SwiftUI

struct SavedWalksView: View {
    let store: SavedWalkStore
    @State private var walks: [Walk] = []
    @State private var loadError: String?

    var body: some View {
        NavigationStack {
            content
                .navigationTitle("Saved Walks")
                .task { await loadSavedWalks() }
                .refreshable { await refreshFromNetwork() }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let loadError, walks.isEmpty {
            ContentUnavailableView(
                "Can’t Load Saved Walks",
                systemImage: "exclamationmark.circle",
                description: Text(loadError)
            )
        } else if walks.isEmpty {
            ContentUnavailableView(
                "No Saved Walks",
                systemImage: "bookmark",
                description: Text("Save a walk to find it here offline.")
            )
        } else {
            List(walks) { walk in
                walkRow(for: walk)
            }
        }
    }

    // Read the local copy before making a network request.
    private func loadSavedWalks() async {
        do {
            walks = try await store.loadSnapshot()
        } catch {
            loadError = "Your saved walks couldn’t be opened."
        }
    }

    private func refreshFromNetwork() async {
        do {
            walks = try await store.refresh()
            loadError = nil
        } catch {
            // A failed refresh must not clear the visible local copy.
        }
    }

    private func walkRow(for walk: Walk) -> some View {
        Label(walk.name, systemImage: "figure.walk")
            .accessibilityHint("\\(walk.minutes) minute walk")
    }
}

#Preview("Saved snapshot") {
    SavedWalksView(store: .preview(with: [.pierLoop]))
}

#Preview("Empty snapshot") {
    SavedWalksView(store: .preview(with: []))
}`),
    file('store', 'SavedWalkStore.swift', 'swift', ['Harbor', 'Saved Walks'], 'app', `import Foundation

actor SavedWalkStore {
    let snapshotURL: URL
    let fetch: @Sendable () async throws -> [Walk]

    static var live: SavedWalkStore {
        let folder = URL.applicationSupportDirectory
            .appending(path: "Harbor", directoryHint: .isDirectory)
        return SavedWalkStore(snapshotURL: folder.appending(path: "saved-walks.json")) {
            let url = URL(string: "https://harbor.example/walks/saved.json")!
            let (data, _) = try await URLSession.shared.data(from: url)
            return try JSONDecoder().decode([Walk].self, from: data)
        }
    }

    static func preview(with walks: [Walk]) -> SavedWalkStore {
        let url = URL.temporaryDirectory.appending(path: UUID().uuidString)
        let store = SavedWalkStore(snapshotURL: url) { walks }
        try? JSONEncoder().encode(walks).write(to: url)
        return store
    }

    func loadSnapshot() throws -> [Walk] {
        do {
            let data = try Data(contentsOf: snapshotURL)
            return try JSONDecoder().decode([Walk].self, from: data)
        } catch CocoaError.fileReadNoSuchFile {
            return []
        }
    }

    func refresh() async throws -> [Walk] {
        let updated = try await fetch()
        try writeSnapshot(updated)
        return updated
    }

    private func writeSnapshot(_ walks: [Walk]) throws {
        let folder = snapshotURL.deletingLastPathComponent()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let data = try JSONEncoder().encode(walks)
        try data.write(to: snapshotURL, options: .atomic)
    }
}`),
    file('walk', 'Walk.swift', 'swift', ['Harbor', 'Models'], 'app', `import Foundation

struct Walk: Codable, Equatable, Identifiable, Sendable {
    let id: String
    let name: String
    let minutes: Int

    static let pierLoop = Walk(
        id: "pier-loop",
        name: "North Pier Loop",
        minutes: 24
    )
}`),
    file('assets', 'Assets.xcassets', 'assets', ['Harbor'], 'app', `{
  "info": { "author": "xcode", "version": 1 },
  "colors": {
    "AccentColor": { "light": "#167FA0", "dark": "#6CC2DC" }
  },
  "appIcon": "AppIcon"
}`),
    file('tests', 'SavedWalkStoreTests.swift', 'swift', ['HarborTests'], 'tests', `import Foundation
import Testing
@testable import Harbor

struct SavedWalkStoreTests {
    @Test("Saved walks are available without a connection")
    func loadsSnapshotWithoutNetwork() async throws {
        let url = try snapshotURL()
        let store = SavedWalkStore(snapshotURL: url) {
            throw URLError(.notConnectedToInternet)
        }

        let saved = try await store.loadSnapshot()

        #expect(saved == [.pierLoop])
    }

    @Test("Failed refresh leaves the snapshot on disk")
    func keepsSnapshotWhenRefreshFails() async throws {
        let url = try snapshotURL()
        let store = SavedWalkStore(snapshotURL: url) {
            throw URLError(.notConnectedToInternet)
        }

        await #expect(throws: URLError.self) {
            try await store.refresh()
        }
        let saved = try await store.loadSnapshot()
        #expect(saved == [.pierLoop])
    }

    private func snapshotURL() throws -> URL {
        let folder = URL.temporaryDirectory.appending(path: UUID().uuidString)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let url = folder.appending(path: "saved-walks.json")
        try JSONEncoder().encode([Walk.pierLoop]).write(to: url, options: .atomic)
        return url
    }
}`),
    file('release', 'Release.xcconfig', 'config', ['Configuration'], 'app', `// Harbor · app target · Release

PRODUCT_NAME = Harbor
PRODUCT_BUNDLE_IDENTIFIER = org.harborwalks.Harbor
IPHONEOS_DEPLOYMENT_TARGET = 17.0
TARGETED_DEVICE_FAMILY = 1,2
SWIFT_VERSION = 6.0
MARKETING_VERSION = 1.4.0
CURRENT_PROJECT_VERSION = 128
ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon

// Keep the test host on the same minimum deployment.`),
    file('test-config', 'Tests.xcconfig', 'config', ['Configuration'], 'tests', `// HarborTests · hosted unit test target

PRODUCT_NAME = HarborTests
PRODUCT_BUNDLE_IDENTIFIER = org.harborwalks.HarborTests
IPHONEOS_DEPLOYMENT_TARGET = 18.0
TEST_HOST = $(BUILT_PRODUCTS_DIR)/Harbor.app/$(BUNDLE_EXECUTABLE_FOLDER_PATH)/Harbor
BUNDLE_LOADER = $(TEST_HOST)
SWIFT_VERSION = 6.0`),
    file('offline-doc', 'OfflineWalks.md', 'file', ['Documentation'], null, `# Offline Saved Walks

## Read from disk first

SavedWalksView uses loadSnapshot when the screen opens.
An empty snapshot means a user has not saved any walks yet.
Do not replace cached walks when a network refresh fails.

## Release checklist

- Harbor supports iPhone and iPad. The offline guide requires iOS 18.0;
  the Release configuration still advertises iOS 17.0.
- The app target includes SavedWalksView.swift and SavedWalkStore.swift.
- HarborTests is hosted by Harbor and includes SavedWalkStoreTests.swift.
- In a fresh process with networking unavailable, the North Pier Loop
  seeded by the test fixture is still returned by loadSnapshot.

## References

- SavedWalkStore.swift: loadSnapshot, refresh
- SavedWalkStoreTests.swift: loadsSnapshotWithoutNetwork
- Release.xcconfig, Tests.xcconfig`)
  ].map(item => [item.id, item]));

  const group = (id, name, children) => ({ id, name, children });
  const tree = [
    group('harbor', 'Harbor', [
      'app', group('saved', 'Saved Walks', ['saved-walks', 'store']),
      group('models', 'Models', ['walk']), 'assets'
    ]),
    group('harbor-tests', 'HarborTests', ['tests']),
    group('configuration', 'Configuration', ['release', 'test-config']),
    group('documentation', 'Documentation', ['offline-doc'])
  ];
  const targets = {
    app: { name: 'Harbor', kind: 'Application', bundle: 'org.harborwalks.Harbor', minimum: '17.0', config: 'release', sources: ['app', 'saved-walks', 'store', 'walk'] },
    tests: { name: 'HarborTests', kind: 'Unit Testing Bundle', bundle: 'org.harborwalks.HarborTests', minimum: '18.0', config: 'test-config', host: 'Harbor', sources: ['tests'] }
  };
  const tests = [
    { file: 'tests', symbol: 'loadsSnapshotWithoutNetwork', name: 'Saved walks are available without a connection' },
    { file: 'tests', symbol: 'keepsSnapshotWhenRefreshFails', name: 'Failed refresh leaves the snapshot on disk' }
  ];
  const issues = [{ file: 'saved-walks', symbol: 'loadSavedWalks', token: 'loadError = "Your', severity: 'warning', message: 'A successful local load does not clear a previous load error.' }];

  window.HarborProject = { files, tree, targets, tests, issues };
})();
