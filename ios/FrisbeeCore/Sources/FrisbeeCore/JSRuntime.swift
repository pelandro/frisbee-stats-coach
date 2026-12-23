import Foundation
#if canImport(JavaScriptCore)
import JavaScriptCore
#else
import CJavaScriptCore
#endif

public struct EngineError: Error, CustomStringConvertible, Equatable {
    public let message: String
    public var description: String { message }
}

/// Un contesto JavaScriptCore isolato con il motore caricato. Si usa l'interfaccia C di JavaScriptCore,
/// la stessa su iOS e su Linux: il codice provato nei test è quello che gira sul telefono.
/// Non è «thread safe»: va usato sempre dallo stesso thread (nell'app: quello principale).
final class JSRuntime {
    private let context: JSGlobalContextRef
    private let store: KeyValueStore

    // le funzioni C non possono catturare nulla: il deposito si ritrova a partire dal contesto
    private static var stores: [OpaquePointer: KeyValueStore] = [:]
    private static let lock = NSLock()

    init(script: String, store: KeyValueStore) throws {
        guard let context = JSGlobalContextCreate(nil) else { throw EngineError(message: "contesto JavaScript non creato") }
        self.context = context
        self.store = store
        Self.lock.lock(); Self.stores[context] = store; Self.lock.unlock()
        installHost()
        try evaluate(script)
    }

    deinit {
        Self.lock.lock(); Self.stores[context] = nil; Self.lock.unlock()
        JSGlobalContextRelease(context)
    }

    private static func store(of ctx: JSContextRef?) -> KeyValueStore? {
        guard let ctx, let global = JSContextGetGlobalContext(ctx) else { return nil }
        lock.lock(); defer { lock.unlock() }
        return stores[global]
    }

    private static func string(_ value: JSStringRef) -> String {
        String(decoding: UnsafeBufferPointer(start: JSStringGetCharactersPtr(value), count: JSStringGetLength(value)), as: UTF16.self)
    }
    private static func string(_ ctx: JSContextRef, _ value: JSValueRef?) -> String? {
        guard let value, let ref = JSValueToStringCopy(ctx, value, nil) else { return nil }
        defer { JSStringRelease(ref) }
        return string(ref)
    }
    private static func makeString(_ s: String) -> JSStringRef {
        let units = Array(s.utf16)   // UTF-16 e non C-string: un testo può contenere il carattere zero
        return units.withUnsafeBufferPointer { JSStringCreateWithCharacters($0.baseAddress, $0.count) }
    }
    private static func makeValue(_ ctx: JSContextRef, _ s: String) -> JSValueRef {
        let ref = makeString(s); defer { JSStringRelease(ref) }
        return JSValueMakeString(ctx, ref)
    }
    private static func argument(_ ctx: JSContextRef, _ args: UnsafePointer<JSValueRef?>?, _ count: Int, _ i: Int) -> String? {
        guard let args, i < count else { return nil }
        return string(ctx, args[i])
    }

    private func installHost() {
        let host = JSObjectMake(context, nil, nil)
        func add(_ name: String, _ callback: JSObjectCallAsFunctionCallback, to object: JSObjectRef) {
            let ref = Self.makeString(name); defer { JSStringRelease(ref) }
            JSObjectSetProperty(context, object, ref, JSObjectMakeFunctionWithCallback(context, ref, callback), JSPropertyAttributes(kJSPropertyAttributeNone), nil)
        }
        add("storageGet", { ctx, _, _, count, args, _ in
            guard let ctx else { return nil }
            guard let key = JSRuntime.argument(ctx, args, count, 0), let value = JSRuntime.store(of: ctx)?.value(forKey: key) else { return JSValueMakeNull(ctx) }
            return JSRuntime.makeValue(ctx, value)
        }, to: host!)
        add("storageSet", { ctx, _, _, count, args, _ in
            guard let ctx else { return nil }
            guard let key = JSRuntime.argument(ctx, args, count, 0), let value = JSRuntime.argument(ctx, args, count, 1) else { return JSValueMakeBoolean(ctx, false) }
            return JSValueMakeBoolean(ctx, JSRuntime.store(of: ctx)?.set(value, forKey: key) ?? false)
        }, to: host!)
        add("storageRemove", { ctx, _, _, count, args, _ in
            guard let ctx else { return nil }
            if let key = JSRuntime.argument(ctx, args, count, 0) { JSRuntime.store(of: ctx)?.remove(key) }
            return JSValueMakeUndefined(ctx)
        }, to: host!)
        add("storageKeys", { ctx, _, _, _, _, _ in
            guard let ctx else { return nil }
            let keys = JSRuntime.store(of: ctx)?.keys() ?? []
            let json = (try? JSONSerialization.data(withJSONObject: keys)).map { String(decoding: $0, as: UTF8.self) } ?? "[]"
            return JSRuntime.makeValue(ctx, json)
        }, to: host!)
        let name = Self.makeString("__host"); defer { JSStringRelease(name) }
        JSObjectSetProperty(context, JSContextGetGlobalObject(context), name, host, JSPropertyAttributes(kJSPropertyAttributeNone), nil)
    }

    private func evaluate(_ script: String) throws {
        let source = Self.makeString(script); defer { JSStringRelease(source) }
        var exception: JSValueRef?
        _ = JSEvaluateScript(context, source, nil, nil, 1, &exception)
        if let exception { throw EngineError(message: "motore non caricato: " + (Self.string(context, exception) ?? "errore sconosciuto")) }
    }

    /// Chiama `FS_call(metodo, argomenti)` e restituisce il testo JSON di risposta.
    func call(_ method: String, _ json: String) throws -> String {
        let name = Self.makeString("FS_call"); defer { JSStringRelease(name) }
        var exception: JSValueRef?
        guard let value = JSObjectGetProperty(context, JSContextGetGlobalObject(context), name, &exception),
              let function = JSValueToObject(context, value, &exception) else { throw EngineError(message: "FS_call non trovata") }
        var arguments: [JSValueRef?] = [Self.makeValue(context, method), Self.makeValue(context, json)]
        let result = JSObjectCallAsFunction(context, function, nil, arguments.count, &arguments, &exception)
        if let exception { throw EngineError(message: Self.string(context, exception) ?? "errore JavaScript") }
        guard let out = Self.string(context, result) else { throw EngineError(message: "risposta vuota dal motore") }
        return out
    }
}
