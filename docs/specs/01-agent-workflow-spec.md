# Spec 01 — Agent Workflow, Fast Feedback & UI Guardrails

> **Thuộc:** [Bước 1 trong SpaceVibe Master Spec](./00-spacevibe-master-spec.md)
> **Mục tiêu:** Thiết lập đường ray gọn, nhanh và chặt chẽ cho Coding Agents trên monorepo SpaceVibe (~6,609 file kiểm kiểu): cắt log rác đốt context, sửa lỗ hổng kiểm tra file untracked, và khóa cứng design token UI bằng per-file ratchet.

---

## 1. Số đo thực tế trên Repo & Những điểm đã điều chỉnh

| Lệnh kiểm tra                | Thời gian đo thực tế | Phát hiện & Quyết định                                                                                     |
| ---------------------------- | -------------------- | ---------------------------------------------------------------------------------------------------------- |
| `oxfmt --check`              | **~1.08 s**          | Chạy toàn cây cực nhanh → giữ nguyên trong `bun run check`                                                 |
| `oxlint` _(thiếu `--quiet`)_ | ~1.5 s               | Xả **14,529 dòng / 774 KB (820 warnings)** → đổi mặc định `bun run lint` sang `--quiet`                    |
| `oxlint --quiet`             | **~0.83 s**          | Gọn, dưới 5 dòng khi pass                                                                                  |
| `bun run typecheck`          | **~3.00 s**          | Full 9 projects + Effect diagnostics đã chỉ mất 3 giây → **không cần** tạo `check:fast` dùng `tsrs` nữa    |
| `bun run brand:check`        | **~0.96 s**          | Trước đây chỉ quét `git ls-files --stage -z` → bổ sung `--others --exclude-standard -z` để bắt file mới    |
| Bộ UI structural tests (3)   | **~1.14 s**          | `uiFontSize.test.ts` đặt `MAX_FIXED_TEXT_SIZES = 23` trong khi thực tế chỉ còn 13 hit → hở 10 slot lọt lỗi |
| `bun run i18n:check`         | **~1.15 s**          | Đủ nhanh để gộp thẳng vào `bun run check:ui`                                                               |

### Các hạng mục đã cắt bỏ (tránh over-engineering)

- **Bỏ `check:fast` (`tsrs` + `affectedProjects`) & `workspace-check.ts`:** Vì `bun run typecheck` toàn cây đã chỉ mất 3.0s, tạo thêm lớp wrapper `tsrs` chỉ gây trùng lặp và bỏ sót Effect language-service diagnostics.
- **Bỏ `uiColorTokens.test.ts`:** Quét thực tế chỉ có 8 file dùng class hex ngoài `theme/` và `canvas/` (phần lớn là màu icon/chrome cố ý; 3 file onboarding dọn trực tiếp ở Bước 3).
- **Bỏ `docs/agent-map.md` & `scripts/agent-map.test.ts`:** Agent tra file bằng `rg` mất <0.2s; duy trì drift test cho anchor Markdown sẽ fail vặt mỗi lần refactor.
- **Bỏ 2 skill mới (`ui-work`, `cross-layer-rpc`):** Nội dung trùng trực tiếp với `AGENTS.md`, dễ lệch chuẩn khi bảo trì.
- **Hoãn `ui-snapshot.ts` & cổng động `vitest.browser.config.ts`:** Chỉ bổ sung khi thực sự có nhu cầu đa worktree browser song song hoặc chụp batch UI.

---

## 2. Thiết kế Chi tiết Phần Thực Thi (Bước 1)

### 2.1. Silent Lint, `check:ui` & Cổng Cuối `check` (`package.json`)

- `"lint"`: `"oxlint --quiet --report-unused-disable-directives && bun run server-sync-fs:check"`
- `"lint:warnings"`: `"oxlint --report-unused-disable-directives"` (dùng khi chủ động dọn warning)
- `"check:ui"`: `"bun run --cwd apps/web test src/uiFontSize.test.ts src/hasSelectorVariants.test.ts src/settingsSearchRows.test.ts && bun run i18n:check"`
- `"check"`: `"bun run fmt:check && bun run lint && bun run typecheck && bun run brand:check && bun run check:ui"`

### 2.2. Mở rộng `brand:check` & Sửa Ghi chú CI

- **[scripts/check-brand-identity.ts](../../scripts/check-brand-identity.ts):** `readTrackedFiles` gộp `git ls-files --stage -z` (lọc bỏ gitlink `160000 `) và `git ls-files --others --exclude-standard -z` (bỏ trùng lặp) để phát hiện từ khóa thương hiệu cũ ngay trên file mới chưa `git add`, trong khi vẫn giữ hành vi báo lỗi khi file tracked bị xóa mất trên đĩa.
- **[scripts/pre-push-check.ts](../../scripts/pre-push-check.ts), [.githooks/pre-push](../../.githooks/pre-push), [CONTRIBUTING.md](../../CONTRIBUTING.md):** Xóa câu sai sự thật _"CI still checks the whole tree"_ vì `.github/workflows/ci.yml` đang để `workflow_dispatch`; ghi rõ `bun run check` tại máy local là cổng kiểm chứng bắt buộc.

### 2.3. Per-File Font Size Ratchet (`apps/web/src/uiFontSize.test.ts`)

- Thay trần đếm tổng `MAX_FIXED_TEXT_SIZES = 23` bằng bảng định mức theo từng file `ALLOWED_LEGACY_FIXED_TEXT_SIZES: Readonly<Record<string, number>>`.
- Test sẽ fail ngay nếu:
  - File mới (không có trong bảng) xuất hiện bất kỳ cỡ chữ cố định nào (`text-xs`, `text-sm`, `text-base`, `text-[9px..14.5px]`).
  - File legacy vượt quá định mức cho phép.
  - File legacy đã được dọn giảm xuống nhưng chưa hạ định mức trong bảng (ratchet chỉ giảm, không tăng).

### 2.4. Dọn `verify` Skill & Cập nhật `AGENTS.md`

- **[.claude/skills/verify/SKILL.md](../../.claude/skills/verify/SKILL.md):** Giữ các lưu ý xác đáng về cổng, `SPACEVIBE_AUTH_TOKEN`, `VITE_DEV_SERVER_URL`, `VITE_WS_URL`, in-session navigation và Playwright; xóa phần tham chiếu nhánh cũ (`agent/mind-feature-rebased`, `agent/kanban-v2-clean`), tọa độ click cứng `1600x1200`, và mục `Devin Secrets Needed`.
- **[AGENTS.md](../../AGENTS.md):** Cập nhật mục _Verification and completion_ ghi rõ lệnh `bun run check`, `bun run check:ui`, và quy tắc chạy `bun run lint` thay vì `oxlint` không `--quiet`; đồng thời đồng bộ mục _Beta and Stable_ sau khi cắt Beta diagnostics.
