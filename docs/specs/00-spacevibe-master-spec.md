# SpaceVibe Master Spec & Phased Roadmap

> **Trạng thái:** Verified v1.1 (Baseline `v0.1.0` — root commit `e44fc18`)
> **Định vị:** Local-first, multi-provider Agentic Development Environment (ADE) cho Desktop, Web, Server và CLI.
> **Mục tiêu dài hạn:** Xây dựng sản phẩm độc lập mang bản sắc thị giác và trải nghiệm riêng của **SpaceVibe** (`dev.spacevibe.app`, `spacevibe.dev`), tối ưu cho tốc độ phát triển bằng đa Agent và sẵn sàng mở mã nguồn (MIT Open Source) bất cứ lúc nào.

---

## 1. Bức tranh hiện tại & Kiểm chứng thực tế (`v0.1.0`)

Monorepo đã hoàn tất giai đoạn dọn dẹp nền tảng và tái tạo lịch sử Git sạch (`.git` ~29 MB, 1 root commit duy nhất):

| Thành phần                 | Thực trạng đã kiểm chứng trên `main`                                                                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Workspaces cốt lõi (7)** | `apps/desktop`, `apps/server`, `apps/web`, `apps/e2e`, `packages/contracts`, `packages/shared`, `scripts`                                                                    |
| **Quy mô & Tốc độ build**  | ~6,609 file kiểm kiểu; `bun run typecheck` toàn bộ 9 projects (gồm Effect diagnostics) chỉ mất **~3.0 s**; `oxlint --quiet` mất **~0.83 s** (5,021 files)                    |
| **Định danh kỹ thuật**     | Scope `@spacevibe/*`, CLI `spacevibe`, URI `spacevibe://`, thư mục dữ liệu `~/.spacevibe` (`~/.spacevibe-dev`), biến môi trường `SPACEVIBE_*`, bundle ID `dev.spacevibe.app` |
| **Các phần đã loại bỏ**    | Toàn bộ 5 workspace cloud/marketing/profile cũ, thanh toán Polar/paywall, hồ sơ công khai, banner quảng bá, nền ASCII/đền cũ và popup lịch sử phát hành cũ                   |
| **Cần cắt tiếp ở runtime** | Telemetry desktop (`diagnostics.spacevibe.dev` đang bật mặc định ở production), server billing/pro/account reporters, và cloud account runtime (`accountAuth`/`WorkOS`)      |
| **Pháp lý & CI**           | Giấy phép MIT hợp lệ (`LICENSE`, `README.md`); toàn bộ GitHub Actions đang để chế độ `workflow_dispatch` thủ công                                                            |

---

## 2. Nguyên tắc kiến trúc bất biến

1. **Local-First & Multi-Provider:** Mọi tính năng cốt lõi vận hành trọn vẹn trên máy người dùng. Các provider adapter (`Codex`, `Claude`, `Antigravity`, `Cursor`, `OpenCode`, ...) giữ đúng biên giới giao thức riêng thông qua `packages/contracts` và `apps/server/src/provider/Layers/*`.
2. **Biên giới Package nghiêm ngặt:**
   - `packages/contracts`: Chỉ chứa schema và hợp đồng dữ liệu xuyên tiến trình (Effect Schema), không chứa logic điều phối runtime.
   - `packages/shared`: Chứa tiện ích dùng chung với subpath export tường minh (không dùng barrel `index.ts`).
   - Tiến trình hệ điều hành, shell và xử lý đường dẫn Windows bắt buộc đi qua lớp nền tảng dùng chung (`windows-runtime:check`).
3. **An toàn Dữ liệu & Migration:** Không bao giờ xóa hoặc sửa đổi hồi tố các migration SQLite đã phát hành (`apps/server/src/persistence/Migrations/*`, `migrations:check`, `AccountMigrationLineage.ts`). Mọi thay đổi schema về sau phải mang tính cộng thêm (additive).
4. **Kỷ luật Thay đổi Giao diện (UI Gate):** Mọi thay đổi hiển thị hoặc tương tác người dùng phải nằm trong phạm vi được duyệt rõ ràng, dùng hệ thống token chữ `text-ui*` / `text-chat*`, không xếp chồng Tailwind `:has()` với `*:`/`**:`, và tái sử dụng primitive trong `apps/web/src/components/ui/*`.

---

## 3. Lộ trình thực thi đã kiểm chứng (4 Bước Rút Gọn)

Sau khi đo đạc trực tiếp trên codebase, lộ trình được tinh gọn thành **4 bước nối tiếp**, loại bỏ các công cụ thừa (`check:fast` dùng `tsrs`, `uiColorTokens` ratchet, `docs/agent-map.md` + drift test, 2 skill trùng `AGENTS.md`, và việc tách mega-file đại trà không có task cụ thể):

```mermaid
flowchart LR
  S1["Bước 1: Guardrails gọn"] --> S2["Bước 2: Cắt Telemetry & Cloud Runtime (2A → 2B)"]
  S2 --> S3["Bước 3: AppRail 4 mục & Màu #E34998"]
  S3 --> S4["Bước 4: Packaging & Public OSS Gate"]
```

---

### Bước 1 — Agent Workflow & Guardrails Gọn

> **Đặc tả chi tiết:** Xem [01-agent-workflow-spec.md](./01-agent-workflow-spec.md).

- Đổi `bun run lint` sang `oxlint --quiet` (cắt ~774 KB / 820 warning log rác) và giữ `lint:warnings` khi cần dọn warning.
- Sửa `brand:check` để quét cả file mới chưa `git add` (`git ls-files --others --exclude-standard`).
- Nâng cấp `apps/web/src/uiFontSize.test.ts` sang **per-file ratchet** khóa chặt từng file legacy.
- Thêm `bun run check:ui` (3 bài test kiến trúc UI + `i18n:check`) và cổng tổng local `bun run check` (`fmt:check` + `lint` + `typecheck` + `brand:check` + `check:ui`), đồng thời sửa ghi chú CI sai sự thật trong pre-push và `CONTRIBUTING.md`.
- Dọn `.claude/skills/verify/SKILL.md` (gỡ nhánh cũ và mục secrets lỗi thời) và cập nhật `AGENTS.md`.

---

### Bước 2 — Cắt hẳn Telemetry/Diagnostics & Cloud Account/Billing Runtime (Local-First)

Đẩy lên làm ngay trước UI vì desktop production vẫn tự gửi sự kiện và server vẫn khởi chạy các vòng lặp billing/cloud:

1. **Bước 2A — Cắt hẳn Telemetry, Diagnostics, Billing/Pro & Cloud Reporters (làm ngay):**
   - **Desktop Telemetry & Diagnostics:** Gỡ hoàn toàn `ProductAnalytics`, `ReliabilityReporter`, `BetaDiagnostics`, `HostUsageRelay`, `BetaUsageSnapshot`, `HostUsageSnapshot` và mọi endpoint tới `diagnostics.spacevibe.dev`. Giữ lại `diagnosticsRedaction.ts` (local browser automation) và `diagnosticIssue.ts` (local operational log).
   - **Server Billing / Pro / Cloud Reporters:** Gỡ `proEntitlement*`, `remoteBillingPolicy*`, `accountUsageReporter*`, `accountInboxReporter*`, `accountLiveActivityReporter*`, `InboxRecapHistory`, và gỡ toàn bộ boot wiring tương ứng khỏi `apps/server/src/main.ts`.
   - **Mở khóa SSH trên Stable:** Gỡ `SSH_HOSTS_BETA_FEATURE` khỏi `BETA_ONLY_FEATURES` (`BETA_ONLY_FEATURES = []`).
   - **Giữ nguyên bất biến:** `CodexAccount` / `ClaudeAccount` (provider local), `profileStats` / `recapStats` (local), và toàn bộ `Migrations/*` + `AccountMigrationLineage.ts`.

2. **Bước 2B — Tách hoàn toàn Cloud Account Runtime (`accountAuth` / `WorkOS` / `cloudflare`):**
   - Tách riêng thành Work Package kế tiếp vì chạm ~70 file kết nối chéo giữa `sshHostRuntime`, `remotePairing/management`, `hostConnections/*` và `wsAccountRpc`.
   - Mục tiêu của 2B: tách `RemoteAccountBinding` khỏi các module SSH và LAN pairing local, sau đó gỡ nốt `accountAuth`, `accountSession`, `wsAccountRpc`, `cloudflare/*`, `useAccount`, `accountReactQuery` và `api.spacevibe.dev`.

---

### Bước 3 — Shell Gọn & Nhận Diện SpaceVibe (`#E34998`)

1. **Tinh gọn AppRail mặc định giữ 4 mục (`apps/web/src/appRail.logic.ts`):**
   - Hiển thị mặc định 4 đích cốt lõi: `home`, `canvas`, `pullRequests`, `automations`.
   - Đặt `DEFAULT_HIDDEN_RAIL_ITEMS = ["inbox", "spaces", "kanban", "tasks", "studio"]` (người dùng vẫn bật lại được trong Customize), gỡ bỏ migration `revealHubsRailItemOnce`.
2. **Hệ màu nhận diện SpaceVibe (`#E34998`):**
   - Thay thế preset mặc định `"spacevibe"` trong `theme.seed.generated.ts`:
     - **Dark mode:** `accent: "#e34998"`
     - **Light mode:** `accent: "#e34998"` (owner, 2026-12-08: Spore restyle keeps the brand pink in both modes; primary buttons use semibold text to offset the ~3.6:1 white-on-pink contrast)
   - **Spore restyle (owner, 2026-12-08):** Uniswap Spore style, current layout kept (no top bar). `spacevibe` surfaces light `#FFFFFF`/`#F9F9F9`, dark `#131313`/`#1B1B1B`, hairline borders, opaque windows by default, pill buttons, solid pink primary/send button, Light/Dark quick toggle at the bottom of the AppRail, empty-thread landing groups heading + composer in one centered 24px card.
   - Đồng bộ 3 file onboarding (`OnboardingScreen.tsx`, `ProvidersStep.tsx`, `ReadyStep.tsx`) và `stageTokens.ts` thay màu cứng `#317CFF` sang token accent của theme.
   - `SplashScreen.tsx` và `ChatEmptyStateHero.tsx` đã gọn sẵn và gắn `SpaceVibeLogo`, chỉ đổi 2 chỗ `text-sm` ở `SplashScreen.tsx` sang `text-ui-sm` (không viết lại từ đầu). Onboarding hiện tại là 5 bước (`welcome → agents → import → tasks → ready`).
3. **Mega-files (`Sidebar.tsx`, `ChatView.tsx`):**
   - Không tách trước đại trà; chỉ áp dụng như nguyên tắc khi có task đụng tới cụm giao diện cụ thể (tách module `< 400 dòng`, giữ nguyên đường cuộn transcript và end-follow).

---

### Bước 4 — Packaging, Release Pipeline & Open-Source Readiness (Khi sắp phát hành)

1. **Đóng gói Desktop macOS (`scripts/build-desktop-artifact.ts`, `docs/release.md`):**
   - Build và kiểm chứng thực tế `.dmg` / `.zip` với bundle ID `dev.spacevibe.app`, nạp Apple Developer ID signing / notarization khi cắt release trên GitHub Releases.
   - Windows/Linux/R2/Beta channel chỉ kích hoạt khi thực sự phát hành đa nền tảng.
2. **Checklist sẵn sàng Open Source (Public Switch Gate):**
   - Chạy toàn bộ `bun run check`, full test suites trên tất cả workspaces và `bun run build:desktop`.
   - Bổ sung `SECURITY.md`, kiểm tra các liên kết ngoài trong `README.md` (`https://spacevibe.dev/`), và bật lại trigger tự động cho `.github/workflows/ci.yml` khi chuyển repo sang public.
   - Rà quét bảo mật lần cuối: không còn bí mật, endpoint nội bộ hay tài sản độc quyền trong working tree và lịch sử Git.

---

## 4. Quy trình vận hành từng bước

1. **Mỗi lần chỉ chạy 1 Work Package gọn:** Không trộn lẫn commit hạ tầng/logic với commit giao diện hoặc format toàn cục.
2. **Duyệt UI bằng ảnh chụp thực tế:** Khi thay đổi hiển thị giao diện, kiểm tra thực tế cả Dark Mode và Light Mode.
3. **Cổng kiểm chứng bắt buộc:**
   - Trong lúc sửa nhanh: `bun run lint`, `bun run check:ui`.
   - Trước khi chốt task: `bun run check` + `bun run migrations:check` / `bun run windows-runtime:check` + Vitest các workspace bị ảnh hưởng.
