// ── 崩溃诊断：把上次启动期间的报错持久化到 localStorage ──
//
// 仓库里已有的 lib/qa-error-log.ts 只在内存里留 ring buffer，进程被系统杀掉时
// 一起没掉，下次启动什么都查不到。这里把「最后一条未捕获报错」写进 localStorage，
// 下次看门狗横幅就能直接显示：上次退出前到底报了什么错。
//
// 判读口径：
// - 下次启动横幅里能看到具体报错 → 是代码异常，按报错修；
// - 横幅里没有报错、却还是短时间连续重启 → 是进程被内存压力杀掉（OOM），
//   方向是减内存，而不是改代码异常。

export type CrashDiagEntry = {
    ts: number;
    kind: "error" | "unhandledrejection";
    message: string;
    source?: string;
};

const KEY = "ai_phone_diag_v1";

function read(): { lastError?: CrashDiagEntry } {
    try {
        const raw = window.localStorage.getItem(KEY);
        return raw ? (JSON.parse(raw) as { lastError?: CrashDiagEntry }) : {};
    } catch {
        return {};
    }
}

function write(entry: { lastError?: CrashDiagEntry }): void {
    try {
        window.localStorage.setItem(KEY, JSON.stringify(entry));
    } catch {
        /* 存不下就算了，不影响使用 */
    }
}

function install(): void {
    if (typeof window === "undefined") return;

    const push = (entry: CrashDiagEntry) => write({ lastError: entry });

    window.addEventListener("error", (event) => {
        const e = event as ErrorEvent;
        push({
            ts: Date.now(),
            kind: "error",
            message: String(e.message || e.error || "未知错误").slice(0, 300),
            source: e.filename ? `${e.filename.split("/").pop()}:${e.lineno}` : undefined,
        });
    });

    window.addEventListener("unhandledrejection", (event) => {
        const reason = (event as PromiseRejectionEvent).reason;
        let message: string;
        if (reason instanceof Error) message = reason.message;
        else message = typeof reason === "string" ? reason : JSON.stringify(reason ?? "未知");
        push({ ts: Date.now(), kind: "unhandledrejection", message: message.slice(0, 300) });
    });
}

/** 读取持久化的最后一条报错（可能为空对象）。 */
export function getCrashDiag(): { lastError?: CrashDiagEntry } {
    return read();
}

/** 清掉诊断记录（看门狗「重置计数」时调用）。 */
export function resetCrashDiag(): void {
    write({});
}

install();
//（注：内容由AI生成）
