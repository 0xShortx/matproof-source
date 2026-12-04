import Foundation

// Matproof Device Agent
// Monitors device compliance and reports to backend

class MatproofAgent {
    private let apiBaseURL: String
    private let deviceId: String
    private let apiKey: String?
    private let checkInterval: TimeInterval = 300 // 5 minutes

    init(apiBaseURL: String, deviceId: String, apiKey: String? = nil) {
        self.apiBaseURL = apiBaseURL
        self.deviceId = deviceId
        self.apiKey = apiKey
    }
    
    // MARK: - Security Checks
    
    func checkSecurityCompliance() -> SecurityStatus {
        return SecurityStatus(
            firewallEnabled: checkFirewall(),
            diskEncryption: checkDiskEncryption(),
            automaticUpdates: checkAutomaticUpdates(),
            screenLock: checkScreenLock()
        )
    }
    
    private func checkFirewall() -> Bool {
        // Check macOS firewall status via system profiler
        let task = Process()
        task.launchPath = "/usr/bin/defaults"
        task.arguments = ["read", "/Library/Preferences/com.apple.alf", "globalstate"]
        
        let pipe = Pipe()
        task.standardOutput = pipe
        task.launch()
        
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        let output = String(data: data, encoding: .utf8) ?? ""
        
        return output.contains("1") || output.contains("2")
    }
    
    private func checkDiskEncryption() -> Bool {
        // Check FileVault status
        let task = Process()
        task.launchPath = "/usr/bin/fdesetup"
        task.arguments = ["status"]
        
        let pipe = Pipe()
        task.standardOutput = pipe
        task.launch()
        
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        let output = String(data: data, encoding: .utf8) ?? ""
        
        return output.contains("FileVault is On")
    }
    
    private func checkAutomaticUpdates() -> Bool {
        // Check automatic update settings
        let task = Process()
        task.launchPath = "/usr/bin/defaults"
        task.arguments = ["read", "/Library/Preferences/com.apple.SoftwareUpdate", "AutomaticCheckEnabled"]
        
        let pipe = Pipe()
        task.standardOutput = pipe
        task.launch()
        
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        let output = String(data: data, encoding: .utf8) ?? ""
        
        return output.contains("1")
    }
    
    private func checkScreenLock() -> Bool {
        // Check if screen lock is configured
        let task = Process()
        task.launchPath = "/usr/bin/defaults"
        task.arguments = ["read", "com.apple.screensaver", "askForPassword"]
        
        let pipe = Pipe()
        task.standardOutput = pipe
        task.launch()
        
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        let output = String(data: data, encoding: .utf8) ?? ""
        
        return output.contains("1")
    }
    
    // MARK: - Software Inventory
    
    func getInstalledApps() -> [InstalledApp] {
        var apps: [InstalledApp] = []
        
        // Get apps from /Applications
        let fileManager = FileManager.default
        let applicationsPath = "/Applications"
        
        do {
            let items = try fileManager.contentsOfDirectory(atPath: applicationsPath)
            for item in items where item.hasSuffix(".app") {
                apps.append(InstalledApp(
                    name: item.replacingOccurrences(of: ".app", with: ""),
                    path: "\(applicationsPath)/\(item)",
                    version: getAppVersion(path: "\(applicationsPath)/\(item)")
                ))
            }
        } catch {
            print("Error reading Applications: \(error)")
        }
        
        return apps
    }
    
    private func getAppVersion(path: String) -> String {
        let infoPlistPath = "\(path)/Contents/Info.plist"
        let task = Process()
        task.launchPath = "/usr/bin/defaults"
        task.arguments = ["read", infoPlistPath, "CFBundleShortVersionString"]
        
        let pipe = Pipe()
        task.standardOutput = pipe
        task.launch()
        
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        return String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "Unknown"
    }
    
    // MARK: - API Reporting
    
    func reportToBackend() {
        let securityStatus = checkSecurityCompliance()
        let installedApps = getInstalledApps()
        
        let report = DeviceReport(
            deviceId: deviceId,
            timestamp: Date(),
            securityStatus: securityStatus,
            installedApps: installedApps,
            osVersion: getOSVersion(),
            hostname: getHostname()
        )
        
        sendReport(report)
    }
    
    private func sendReport(_ report: DeviceReport) {
        guard let url = URL(string: "\(apiBaseURL)/v1/device-agent/report") else { return }
        
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let key = apiKey {
            request.setValue("Bearer \(key)", forHTTPHeaderField: "Authorization")
        }
        
        do {
            let encoder = JSONEncoder()
            encoder.dateEncodingStrategy = .iso8601
            request.httpBody = try encoder.encode(report)
        } catch {
            print("Error encoding report: \(error)")
            return
        }
        
        let task = URLSession.shared.dataTask(with: request) { data, response, error in
            if let error = error {
                print("Error sending report: \(error)")
                return
            }
            
            if let httpResponse = response as? HTTPURLResponse {
                print("Report sent. Status: \(httpResponse.statusCode)")
            }
        }
        
        task.resume()
    }
    
    private func getOSVersion() -> String {
        let task = Process()
        task.launchPath = "/usr/bin/sw_vers"
        task.arguments = ["-productVersion"]
        
        let pipe = Pipe()
        task.standardOutput = pipe
        task.launch()
        
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        return String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines) ?? "Unknown"
    }
    
    private func getHostname() -> String {
        return ProcessInfo.processInfo.hostName
    }
    
    // MARK: - Main Loop
    
    func startMonitoring() {
        print("Matproof Agent started")
        print("Device ID: \(deviceId)")
        print("API URL: \(apiBaseURL)")
        
        // Initial report
        reportToBackend()
        
        // Schedule regular checks
        Timer.scheduledTimer(withTimeInterval: checkInterval, repeats: true) { _ in
            self.reportToBackend()
        }
        
        // Keep the run loop going
        RunLoop.main.run()
    }
}

// MARK: - Data Models

struct SecurityStatus: Codable {
    let firewallEnabled: Bool
    let diskEncryption: Bool
    let automaticUpdates: Bool
    let screenLock: Bool
}

struct InstalledApp: Codable {
    let name: String
    let path: String
    let version: String
}

struct DeviceReport: Codable {
    let deviceId: String
    let timestamp: Date
    let securityStatus: SecurityStatus
    let installedApps: [InstalledApp]
    let osVersion: String
    let hostname: String
}

// MARK: - Main Entry Point

if CommandLine.arguments.count > 1 {
    let apiURL = CommandLine.arguments[1]
    let deviceId = CommandLine.arguments.count > 2 ? CommandLine.arguments[2] : UUID().uuidString
    let apiKey = CommandLine.arguments.count > 3 ? CommandLine.arguments[3] : nil

    let agent = MatproofAgent(apiBaseURL: apiURL, deviceId: deviceId, apiKey: apiKey)
    agent.startMonitoring()
} else {
    print("Usage: matproof-agent <api-url> [device-id] [api-key]")
    print("Example: matproof-agent https://api.matproof.com")
}
