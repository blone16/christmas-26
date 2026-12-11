# Báo cáo nghiệm thu: Năm quả châu và lời chúc Giáng sinh

Ngày kiểm tra: 2026-12-09.

## Môi trường & trình duyệt đã chạy

- **Môi trường test:** Node.js `v24.13.0` (`node --test`), Vite `v8.4.2` (`vite build` & `vite preview` tại `http://127.0.0.1:4173`, `vite` dev tại `http://127.0.0.1:5173`).
- **Trình duyệt:** Playwright `@playwright/test` (`1.65.2`) với Google Chrome headless (`channel: "chrome"`, WebGL qua SwiftShader `--enable-webgl --use-angle=swiftshader --enable-unsafe-swiftshader`).
- **Lưu ý:** Toàn bộ kiểm tra mobile (`390×844` `hasTouch: true`, `844×390`, `360×640`) được chạy bằng viewport và touch emulation trên Google Chrome desktop qua Playwright + CDP, chưa benchmark trên thiết bị điện thoại vật lý.

## Các bộ kiểm thử đã chạy

1. **Unit test (`npm test`):** 55/55 passed.
   - `tests/content.test.js`: xác thực schema `christmas.json` (version 1, đúng 5 thiệp, ID duy nhất, `bauble-1`..`bauble-5`, giữ xuống dòng & không parse HTML).
   - `tests/game.test.js`: state machine thuần (`loading -> searching -> card -> flight -> greeting -> complete`, `error`, idempotency, không lưu tiến độ).
   - `tests/ornaments.test.js`: raycast có che khuất thật, bảo toàn mesh/UV/material gốc, tap tracker (`<= 6px`, pinch, `pointercancel`, `lostpointercapture`, coalesced move).
   - `tests/finale.test.js`: `getFlightPose` trong khung `1440×1000` và `390×844`, `createFlightTimeline`, `reducedMotion`, asset lỗi/tải chậm, `resize()` giữa chừng.
   - `tests/models.test.js`: chuẩn hóa model `fitModel`.
2. **Kiểm thử thành phần thiệp & shader (`node tests/cards.browser.mjs` trên dev server):** PASS.
   - Kiểm tra shader chữ phủ tuyết, font `Spectral SemiBold` tiếng Việt (`Ắ Ề Ỡ Ự Đ`), fallback khi font bị chặn / shader lỗi / mất WebGL context, `reducedMotion`, focus trap, Escape, callback đóng một lần, nội dung dài ~2000 ký tự trên `390×844` và `360×640`.
3. **Kiểm thử vòng đời World (`node --test tests/world-lifecycle.browser.mjs`):** PASS.
4. **Kiểm thử tích hợp sản phẩm đã build (`SITE_URL=http://127.0.0.1:4173 npm run test:browser`):** PASS.
   - Chỉ tải asset từ `/models/pack01/` (bao gồm `Santa.obj`).
   - Đủ 5 lượt mở thiệp theo thứ tự JSON (desktop `1440×1000` và mobile `390×844` touch), bao gồm ít nhất 1 lượt tìm quả sau khi xoay orbit.
   - Chặn chạm nhầm quả khác, drag qua quả mục tiêu, `touchCancel` (`pointercancel`), pinch 2 ngón, click phía sau vật che khuất, double-click/double-Escape đóng thiệp.
   - Tải lại trang ở lượt 3 bắt đầu lại từ lượt 1; không chạy phần kết khi thiệp 5 chưa đóng; phase `complete` không mở lại thiệp.
   - Xoay màn hình (`390×844` ↔ `844×390`) khi đang mở thiệp và khi Santa đang bay; kiểm tra tràn ngang tại `1920×1080` và `360×640`.
   - `reducedMotion: "reduce"` hoàn thành phần kết ngay, giữ camera tĩnh và đóng lời chúc bình thường.
   - Các kịch bản lỗi cố ý (content 404 + nút Tải lại, JSON hỏng, schema sai, Santa 404, shader lỗi) đều giữ cảnh tương tác được và không treo luồng.
5. **Production build (`npm run build`):** exited 0.

## Ảnh chụp màn hình nghiệm thu

Lưu tại `docs/research/christmas-scene/`:
- Desktop `1440×1000`: `searching-1440x1000.png`, `card-1440x1000.png`, `flight-1440x1000.png`, `greeting-1440x1000.png`, `complete-1440x1000.png`
- Mobile `390×844`: `searching-390x844.png`, `card-390x844.png`, `flight-390x844.png`, `greeting-390x844.png`

## Giới hạn đã biết

- `vite build` vẫn giữ cảnh báo chunk `three` lớn hơn 500 kB (`581.58 kB`, gzip `143.92 kB`); đây là ngưỡng mặc định của Vite đối với Three.js trong dự án, không tăng threshold giả tạo.
- Chưa đo hiệu năng trên điện thoại thật; kiểm tra mobile dựa trên Chrome headless + SwiftShader.
- Nội dung `public/content/christmas.json` hiện là placeholder rõ ràng để chủ website tự điền.
