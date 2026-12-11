# Christmas Bauble Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm trò tìm năm quả châu khác sắc độ, mở năm thiệp từ JSON, rồi trình diễn Noel bay ngang và lời chúc phủ tuyết trên môi trường Christmas Pack 1 hiện có.

**Architecture:** Giữ Vite + Three.js và bố cục môi trường pack 1. Tách việc tải cảnh, quả châu, trạng thái trò chơi, thiệp, chữ shader và phần kết thành các module nhỏ; `src/main.js` chỉ kết nối các phần này. Nội dung đọc từ JSON tĩnh, trạng thái chỉ ở bộ nhớ, lời nhắn dùng HTML và tiêu đề dùng một lớp WebGL trong suốt.

**Tech Stack:** JavaScript ESM, Three.js hiện đã cài, OrbitControls, OBJLoader, MTLLoader, GLSL, HTML dialog, CSS, Node test runner, Playwright với Google Chrome. Không thêm framework hay thư viện game.

**Spec:** [2026-12-09-christmas-bauble-cards-design.md](../specs/2026-12-09-christmas-bauble-cards-design.md). Đọc cả spec và plan trước khi triển khai. Yêu cầu lập kế hoạch không đồng nghĩa yêu cầu bắt đầu viết tính năng.

## Global Constraints

- “Chỉ dùng các model từ pack 1; bảo toàn các thư mục asset gốc và bố cục môi trường ở mức có thể. Không đưa pack 2 trở lại.”
- “Giữ thao tác drag để xoay và scroll/pinch để zoom.”
- “Không thêm bảng điều khiển, điểm số, bộ đếm hoặc menu thường trực.”
- “Không lưu tiến độ, không tài khoản, không backend, không ghi JSON từ trình duyệt. Tải lại trang bắt đầu từ lượt một.”
- “Năm lượt, năm quả châu, năm tấm thiệp; mở thiệp theo thứ tự.”
- “Khó nhẹ, ổn định, không tăng độ khó; không tính giờ, không phạt chạm nhầm.”
- “Chọn cây thông lớn nhất và nhiều màu sắc nhất trong cảnh làm cây chơi chính; không mặc định cây bên trái cửa.”
- “Đóng thiệp mới bắt đầu lượt tiếp theo.”
- “Tiêu đề thiệp và lời chúc cuối có hiệu ứng chữ phủ tuyết; nội dung dài giữ rõ, dễ đọc.”
- “Không tự thêm nhạc hoặc tiếng nói: đây không phải phạm vi đã chốt.”
- Nội dung thật chưa được cung cấp: dùng placeholder ghi rõ, không tự viết lời nhắn cá nhân thay người dùng.
- Dùng lockfile hiện có. Không cần nâng dependency cho tính năng này. Mọi file mới ghi UTF-8; chú ý PowerShell mặc định có thể làm hỏng tiếng Việt.

## Review Focus

Năm nhóm dễ bị bỏ sót dưới đây đều có kiểm thử được phân công trong task tương ứng:

1. Drag, multi-touch hoặc pointer cancel kết thúc trên quả đúng không được mở thiệp; Task 4 và 9.
2. Double-tap, hai lần đóng liên tiếp hoặc callback kết thúc lặp không được nhảy lượt/chạy Noel hai lần; Task 3 và 8.
3. Resize/xoay điện thoại khi đang đọc hoặc Noel đang bay không làm mất chữ, mở lại điều khiển hay đưa Noel ra ngoài khung; Task 5, 7 và 9.
4. JSON lỗi hoặc Santa tải lỗi vẫn để ngắm cảnh, không treo vòng chơi; Task 1, 7 và 8.
5. Tiếng Việt nhiều dấu, nội dung dài, shader lỗi và reduced motion vẫn đọc/đóng thiệp và hoàn thành được; Task 5, 6 và 9.

## Hiện trạng đã kiểm tra

- Root chưa có `.git`; không tự tạo repository, worktree hay commit. Nếu lúc thực thi đã có Git, kiểm tra hướng dẫn và dùng nhánh/worktree phù hợp. Commit ở các mốc dưới đây chỉ áp dụng khi Git đã tồn tại và không gom file ngoài phạm vi.
- `src/main.js` hiện phụ trách renderer, đèn, camera fit, tải OBJ/MTL, đổi vật liệu và render khi cần.
- `src/models.js` có `fitModel(object, height, rotationX = 0)`; tái sử dụng, không viết lại chức năng này.
- `public/models/pack01/environment.obj` là bản sao của `christmas-pack-01/Christmas Pack_Free.obj`; giữ nguyên file gốc.
- Camera hiện tại: FOV 40 độ, minDistance 8, minPolarAngle .15, maxPolarAngle PI/2-.05, pan tắt. Tôn trọng các giới hạn này trừ điều chỉnh tối thiểu cần để cả năm quả đều tiếp cận được.
- Các cây ngoài trời lớn nhất có thân cao khoảng 4.109 đơn vị gốc, gồm `.001`, `.003`, `.002`; không chọn theo thứ tự duyệt mesh hoặc mặc định cây trong nhà.
- Cặp mesh lớn nhìn rõ ở góc mở đầu: `Christmass_tree_outdoor_001.001` và `Christmass_tree_outdoor_001_toys.001`. Thân có bounds gốc x[-6.379,-3.781], y[3.204,7.313], z[1.654,4.273]. Đây là lựa chọn triển khai ban đầu trong nhóm cây lớn nhất, cần xác nhận bằng hình render trước khi gắn quả.
- Các quả trang trí nằm trong mesh toys gộp với vật trang trí khác, không phải năm mesh độc lập. Task 2-4 xử lý việc này, không giả định có sẵn `bauble-1` trong OBJ.
- `tests/browser.mjs` hiện kiểm tra không có button và click không tác dụng; phải thay các khẳng định này khi luồng mới được tích hợp, giữ kiểm tra pack-1-only, orbit, zoom và lỗi tải.

## File map và trách nhiệm

| File                                                 | Thao tác       | Trách nhiệm                                                  |
| ---------------------------------------------------- | -------------- | ------------------------------------------------------------ |
| `src/main.js`                                        | sửa            | Khởi động, nối module, đồng bộ trạng thái và render          |
| `src/world.js`                                       | tạo            | Renderer/camera/controls, môi trường và chuyển đổi tọa độ    |
| `src/content.js`                                     | tạo            | Tải và kiểm tra nội dung JSON                                |
| `src/game.js`                                        | tạo            | State machine thuần, không DOM/Three/audio/storage           |
| `src/ornaments.js`                                   | tạo            | Năm quả chơi, vật liệu và tap/raycast có che khuất           |
| `src/ornament-layout.js`                             | tạo            | Tên mesh, anchors đo từ model và thứ tự ID ổn định           |
| `src/cards.js`                                       | tạo            | Dialog, văn bản, focus, đóng thiệp và thông báo tạm          |
| `src/snow-text.js`                                   | tạo            | Texture chữ, renderer shader tiêu đề và fallback             |
| `src/shaders/snow-text.vert.glsl`                    | tạo            | Vertex shader cho lớp chữ                                    |
| `src/shaders/snow-text.frag.glsl`                    | tạo            | Tuyết theo viền glyph, màu chữ và xuất hiện                  |
| `src/finale.js`                                      | tạo            | Model Santa, camera chuyển cảnh, đường bay và vệt tuyết      |
| `src/models.js`                                      | giữ            | Chuẩn hóa model hiện có                                      |
| `src/style.css`, `index.html`                        | sửa            | Canvas toàn màn hình + UI tạm thời, ngôn ngữ tiếng Việt      |
| `public/content/christmas.json`                      | tạo            | Năm thiệp và lời chúc cuối, chủ website chỉnh tại đây        |
| `public/models/pack01/Santa.obj`                     | tạo bản sao    | Santa từ `christmas-pack-01/Separate_assets_obj/Santa.obj`   |
| `public/fonts/`                                      | thêm tối thiểu | Một font có dấu tiếng Việt cho tiêu đề và giấy phép          |
| `tests/content.test.js`, `tests/game.test.js`        | tạo            | Dữ liệu và quy tắc luồng                                     |
| `tests/ornaments.test.js`, `tests/finale.test.js`    | tạo            | Picking thật, đầu vào pointer, đường bay và một lần kết thúc |
| `tests/browser.mjs`                                  | sửa            | Desktop/mobile, luồng đầy đủ và các lỗi đầu vào              |
| `tests/fixtures/`                                    | tạo khi cần    | JSON dài/lỗi dùng chung cho kiểm tra                         |
| `docs/research/christmas-scene/bauble-layout.md`     | tạo            | Bằng chứng chọn cây/anchor và kích thước tap                 |
| `docs/research/christmas-scene/game-verification.md` | tạo            | Screenshot, kiểm tra thật đã chạy và giới hạn                |
| `README.md`                                          | sửa            | Chỉnh JSON, chạy ứng dụng, kiểm tra và hành vi               |

Không tạo engine chung, service locator, event bus hoặc abstraction chỉ để phục vụ kiểm thử.

## Contract chung giữa các task

```js
// ChristmasContent
{
  version: 1,
  cards: [
    { id: 'card-1', ornamentId: 'bauble-1', title: '[Tiêu đề thiệp 1]', body: '[Lời nhắn thiệp 1]' }
    // Đúng năm mục; ID quả là hoán vị của bauble-1 ... bauble-5.
  ],
  finale: { title: '[Lời chúc Giáng sinh]', body: '[Nội dung lời chúc cuối]' }
}
// GameState
{ phase: 'loading' | 'searching' | 'card' | 'flight' | 'greeting' | 'complete' | 'error', round: 0, error: null }
// Event
{ type: 'READY' } | { type: 'SELECT', ornamentId: string } |
{ type: 'CLOSE_CARD' } | { type: 'FLIGHT_DONE' } |
{ type: 'CLOSE_GREETING' } | { type: 'ERROR', message: string }
```

`round` là chỉ số 0-4. Nội dung lấy theo `content.cards[state.round]`; vị trí quả lấy qua `ornamentId`. Chỉ event hợp lệ với phase hiện tại mới đổi state. Snapshot không đổi cho event sai, không phát side effect trong reducer.

Các API bên dưới là hợp đồng phải giữ thống nhất; JS dùng JSDoc cho dạng dữ liệu, không cần đổi sang TypeScript.

---

### Task 1: JSON nội dung có kiểm tra trước khi chơi

**Files:** Create `public/content/christmas.json`, `src/content.js`, `tests/content.test.js`; fixtures nếu kiểm thử cần.

**Interfaces:** Produces `validateContent(input) -> ChristmasContent` và `loadContent(url = '/content/christmas.json') -> Promise<ChristmasContent>`. `validateContent` trả dữ liệu đã kiểm tra hoặc throw `Error` với nguyên nhân rõ ràng; không sửa input.

- [ ] **Step 1 — Viết test lỗi trước:** fixture hợp lệ có đúng năm thiệp; không chấp nhận 4/6 thiệp, duplicate card ID, duplicate/unknown ornament ID, title/body trống hoặc không phải string, version khác 1, thiếu finale. Kiểm tra `body` giữ xuống dòng và không đổi nội dung chứa `<...>` thành DOM.
- [ ] **Step 2 — Chạy RED:** `node --test tests/content.test.js`; xác nhận thất bại do API chưa có hoặc chưa kiểm tra đúng.
- [ ] **Step 3 — Tạo schema và implementation:** đúng năm card; `ornamentId` duy nhất từ bauble-1 tới bauble-5. `loadContent` kiểm tra HTTP success, parse JSON rồi gọi validator. Không fetch trong import module.
- [ ] **Step 4 — Tạo JSON placeholder:** năm tiêu đề/lời nhắn ghi rõ chỗ thay nội dung; finale riêng. Không gắn thông tin cá nhân tự suy đoán.
- [ ] **Step 5 — Chạy GREEN:** `node --test tests/content.test.js`, rồi `npm test`; mọi assertion dữ liệu đều qua. HTTP404/JSON hỏng kiểm tra ở Task 8-9 bằng route thực trong browser, không chỉ giả lập validator.
- [ ] **Step 6 — Mốc lưu:** nếu có Git, commit riêng với nội dung `feat: add validated Christmas card content`.

### Task 2: Tách world và xác định cây/anchor từ asset thật

**Files:** Create `src/world.js`, `src/ornament-layout.js`, `docs/research/christmas-scene/bauble-layout.md`; modify `src/main.js`; retain `src/models.js`, existing browser baseline.

**Interfaces:** Produces `createWorld(canvas) -> World`, với `World.ready: Promise<{environment, bounds}>`, `scene`, `camera`, `controls`, `renderer`, `invalidate()`, `setAnimationActive(key, active)`, `onFrame(callback) -> unsubscribe`, `getOverviewPose() -> {position: Vector3, target: Vector3}`, `dispose()`. Produces `ORNAMENT_LAYOUT` chứa `treeMeshNames`, năm `{id, position:[x,y,z]}` trong hệ tọa độ local của cây và danh sách bề mặt quả dùng lại.

- [ ] **Step 1 — Giữ baseline có thể chạy:** `npm test`; `npm run dev`; `npm run test:browser`. Ghi nhận screenshot pack1 hiện tại. Không biến các test cũ thành kiểm tra game ở task này.
- [ ] **Step 2 — Tách code giữ hành vi:** chuyển đèn, load OBJ/MTL, material conversion, camera fit và resize vào `world.js`; `main.js` gọi API. `ready` chỉ resolve sau toàn bộ texture; giữ `data-scene-state` phục vụ kiểm tra tải, không hiển thị nó trong sản phẩm.
- [ ] **Step 3 — Xác nhận cây:** đo bounds thân + toys và render ở góc đầu. Ưu tiên cặp `.001` đã nêu vì thuộc nhóm cao nhất và thấy rõ; ghi tên mesh/bounds/screenshot trong `bauble-layout.md`. Không chuyển sang cây nhỏ hơn chỉ vì dễ gắn.
- [ ] **Step 4 — Xác định năm bề mặt quả:** inspect geometry toys trong hệ tọa độ gốc; tìm năm quả tròn sẵn có, dùng geometry/UV của asset pack 1 và tách phần bề mặt cần đổi màu khỏi garland/caps. Khi mesh gộp, nhóm connected triangles theo tọa độ welded với tolerance 1e-5; kiểm tra trực quan để không chọn mảnh dây hoặc chỉ một mặt. Ghi descriptor vị trí/bounds và danh sách component ổn định trong layout; không dựa vào UUID runtime. Nếu thiếu năm quả dễ nhìn, nhân bản geometry của một quả pack1 sang anchor khác trên cùng cây, không tải model ngoài.
- [ ] **Step 5 — Giữ tọa độ chính xác:** dùng `localToWorld/worldToLocal`, không cộng tay offset của `fitModel`. Không dịch lại nhà hoặc thay texture chung của môi trường. Những anchor sau nhà hoặc trong phạm vi orbit không nhìn tới phải đổi trước khi hoàn thành task.
- [ ] **Step 6 — Kiểm tra baseline:** `npm test`, `npm run build`, `npm run test:browser`. So sánh screenshot sau tách với baseline; kiểm tra kéo/zoom và resize vẫn hoạt động. Module không dùng listener/render loop cũ trùng lặp. `onFrame` nhận callback `(deltaSeconds)`, chạy trước render khi có animation active; `dispose` gỡ listener và tài nguyên khi app/HMR được tháo, không chỉ phục vụ test.
- [ ] **Step 7 — Mốc lưu:** nếu có Git, `refactor: separate world and document main tree layout`.

### Task 3: State machine năm lượt, không lưu tiến độ

**Files:** Create `src/game.js`, `tests/game.test.js`; consumes Task 1 content.

**Interfaces:** Produces `createGameState() -> GameState`, `reduceGame(state, event, content) -> GameState`, `getTargetId(state, content) -> string|null`. Module không đọc DOM, thời gian, localStorage hoặc Three.js.

- [ ] **Step 1 — Viết test chuyển trạng thái:** initial loading; READY -> searching round0; sai ID giữ nguyên state; đúng ID -> card cùng round; SELECT khi card mở không đổi; CLOSE_CARD mới chuyển searching round+1. Dùng fixture năm mục với thứ tự ornament khác thứ tự số để chứng minh theo JSON.
- [ ] **Step 2 — Viết test phần kết/idempotency:** đóng card cuối -> flight; CLOSE_CARD lặp không đổi; FLIGHT_DONE chỉ flight -> greeting; CLOSE_GREETING chỉ greeting -> complete. READY/SELECT ở complete không restart. ERROR từ loading/searching thành error; không cho chuyển ngược từ complete bởi event stale.
- [ ] **Step 3 — Chạy RED:** `node --test tests/game.test.js`; kiểm tra test bắt được việc nhảy lượt trước khi đóng thiệp và phần kết bị kích hoạt lặp.
- [ ] **Step 4 — Cài reducer:** chỉ các transition trên; `getTargetId` trả ID duy nhất khi searching, còn lại null. State mới sau load trang độc lập, không đọc/ghi bất kỳ storage nào.
- [ ] **Step 5 — Chạy GREEN:** `node --test tests/game.test.js`; `npm test`. Bao gồm test tạo state mới sau complete trở về loading round0.
- [ ] **Step 6 — Mốc lưu:** nếu có Git, `feat: add sequential bauble game state`.

### Task 4: Năm quả châu, màu hue và picking không nhầm drag

**Files:** Create `src/ornaments.js`, `tests/ornaments.test.js`; refine `src/ornament-layout.js`; wire temporary integration in `src/main.js` chỉ qua API công khai.

**Interfaces:** Consumes `World` và `ORNAMENT_LAYOUT`. Produces `createOrnaments({world, layout, onSelect}) -> {setTarget(id|null), setEnabled(boolean), getObject(id), dispose()}`. `onSelect(id)` chỉ xảy ra với tap lên bề mặt nhìn thấy khi enabled; controller vẫn quyết định đúng/sai qua reducer.

- [ ] **Step 1 — Test raycast thật:** tạo scene nhỏ có quả và box che trước bằng Three.js. Assert quả không bị che chọn được, box gần hơn chặn chọn, hai quả chồng nhau chỉ chọn quả trước, invisible object không thành đáp án. Không mock `Raycaster`.
- [ ] **Step 2 — Test phân biệt pointer:** tap di chuyển <=6 CSS px được nhận; >6 px, pointercancel, nhiều hơn một pointer trong gesture, pointer ID không khớp hoặc pointerup ngoài canvas đều không được chọn. Gesture pinch phải xóa candidate cho tới khi mọi pointer nhả. Có thể tách hàm `createTapTracker({thresholdPx,onTap})` trong cùng module để test chuỗi event thuần, rồi browser xác nhận đường đi thật.
- [ ] **Step 3 — Chạy RED:** `node --test tests/ornaments.test.js` trước khi thêm logic này.
- [ ] **Step 4 — Dựng quả từ descriptor:** geometry/UV pack1; clone material chỉ cho bề mặt chơi, không mutate material dùng chung. Dùng bề mặt unlit hoặc ShaderMaterial cùng phép phối màu cho cả năm quả để bóng đổ không tạo đáp án giả; giữ caps/garlands và màu trang trí khác. Giá trị màu cơ sở/độ lệch khởi đầu đặt thành hằng có tên; độ lệch giữ nguyên qua năm lượt, chốt theo screenshot so màu.
- [ ] **Step 5 — Kết nối input:** normalize pointer theo `canvas.getBoundingClientRect()`, raycast scene với occluders thật; clip theo mặt hiển thị. Không dùng hit sphere lớn xuyên nhà để dễ test. Nếu mở rộng vùng chạm, vẫn kiểm tra đường nhìn tới bề mặt; mục tiêu tối thiểu khoảng24 CSS px khi zoom chơi trên mobile, điều chỉnh camera/anchor nếu chưa đạt.
- [ ] **Step 6 — Kiểm tra:** `node --test tests/ornaments.test.js`; `npm test`; browser kiểm tra kéo qua quả không chọn, chạm từng vị trí có thể tới từ orbit. Ghi năm góc nhìn thấy được vào `bauble-layout.md`.
- [ ] **Step 7 — Mốc lưu:** nếu có Git, `feat: add hue baubles and occlusion-aware picking`.

### Task 5: Thiệp HTML tạm thời, đọc được và đóng đúng một lần

**Files:** Create `src/cards.js`; modify `index.html`, `src/style.css`; create `tests/fixtures/cards.html`, `tests/cards.browser.mjs`; browser integration cuối vẫn ở `tests/browser.mjs`.

**Interfaces:** Produces `createCards({root, onCloseCard, onCloseGreeting}) -> {showCard(card), showGreeting(finale,{canClose}), setGreetingClosable(boolean), close(), showNotice(message,{durationMs,reloadAction}), dispose()}`. Tạo sẵn heading HTML dùng làm fallback/accessible name; Task6 tăng cường heading này. `close()` do controller gọi không phát callback người dùng.

- [ ] **Step 1 — Browser assertions trước code:** tạo harness `tests/fixtures/cards.html` import module `cards.js` thật và mở card fixture bằng nút trong harness; harness không import vào production. Trong `tests/cards.browser.mjs`, assert dialog chứa title/body, chỉ một nút đóng; Tab không thoát dialog; Escape đóng như nút. Callback đóng được đếm đúng một lần qua DOM output của harness. Khóa camera và không nhảy hai lượt được kiểm tra với controller thật ở Task8-9.
- [ ] **Step 2 — Chạy RED của slice:** `node tests/cards.browser.mjs` khi Vite đang chạy; phải fail vì module/dialog chưa có. Dùng fixture Task1; mở qua nút của harness để có user activation/focus thực, không thêm hook vào app production.
- [ ] **Step 3 — Dựng dialog:** semantic `<dialog>`, tên từ heading, `textContent` cho JSON, `white-space: pre-wrap` cho body. `cancel` được xử lý để chỉ phát một callback. Pointer/click ở dialog không truyền thành chọn quả phía sau. Trả focus về canvas sau đóng.
- [ ] **Step 4 — CSS responsive:** width tối đa khoảng560px, mobile có gutter16px, `max-height:calc(100dvh - 32px)`, nội dung cuộn. Backdrop blur nhẹ; nền thiệp đủ tương phản. Không đưa counter/menu/game chrome vào body. Hướng dẫn đầu khoảng5 giây và notice lỗi là tạm thời, không toast lặp mỗi lượt.
- [ ] **Step 5 — Kiểm tra nội dung khó:** browser route JSON với title tiếng Việt dài và body khoảng2000 ký tự/đoạn nhiều dòng; tại390x844 và360x640 phải đọc tới cuối/đóng được, kể cả khi xoay ngang lúc dialog mở. Chuỗi `<img src=x onerror=...>` phải hiện như chữ, không tạo img hay chạy event.
- [ ] **Step 6 — Chạy GREEN:** `node tests/cards.browser.mjs`, `npm test`, `npm run build`. Full game ở Task8; không đưa assertion chưa có controller vào browser runner chính để rồi skip.
- [ ] **Step 7 — Mốc lưu:** nếu có Git, `feat: add accessible temporary Christmas cards`.

### Task 6: Tiêu đề shader phủ tuyết, giữ dấu tiếng Việt

**Files:** Create `src/snow-text.js`, hai shader GLSL; add font và license trong `public/fonts/`; modify `src/cards.js`, `src/style.css`, `tests/cards.browser.mjs`; dùng harness Task5 cho browser shader checks.

**Interfaces:** Produces `createSnowText({container, fallbackHeading, reducedMotion}) -> {setText(text), resize(), update(elapsedSeconds)->boolean, dispose()}`. Heading HTML luôn giữ nội dung; canvas shader `aria-hidden=true`. `update` trả true khi còn hiệu ứng xuất hiện, false khi có thể ngừng render.

- [ ] **Step 1 — Test render trước code:** browser mở thiệp có heading `Giáng sinh ấm áp, người thương`; kiểm tra canvas text có render thật và không có lỗi shader, heading accessible đúng chữ. Scenario chặn font phải hiện heading HTML, vẫn đóng được. Test bằng hình render cho chất lượng tuyết, không assert nội dung source shader.
- [ ] **Step 2 — Chạy RED:** `node tests/cards.browser.mjs` với scenario chữ shader chưa có.
- [ ] **Step 3 — Font/texture:** dùng một font self-hosted có đầy đủ glyph tiếng Việt và giấy phép. Đợi `document.fonts.load`, đo/wrap text theo container, render vào CanvasTexture trong suốt ở DPR tối đa2 với padding cho dấu và tuyết. Chỉ dựng lại texture khi text/size đổi, không mỗi frame. Font lỗi dùng heading dự phòng.
- [ ] **Step 4 — Shader tuyết:** import GLSL bằng Vite `?raw`. Fragment shader đọc alpha mask chữ; phát hiện mép trên bằng alpha ở điểm hiện tại và điểm lân cận phía trên (xác nhận chiều UV), thêm noise ổn định tạo tuyết lồi theo từng glyph. Giữ phần chữ còn lại đọc được, không dùng dải trắng ngang toàn title. Vertex shader là quad thông thường; không cần TextGeometry hoặc thư viện chữ mới.
- [ ] **Step 5 — Animation/fallback:** fade/reveal nhẹ dưới1 giây; nếu có vài hạt rơi thì chỉ trong lúc xuất hiện, sau đó đứng yên. Reduced motion render trạng thái cuối tĩnh. Compile/font/context failure không làm hỏng dialog; khôi phục heading thường. Dùng `ResizeObserver` khi dialog mở, tránh tạo renderer/lưu texture mới mỗi lần resize không dispose.
- [ ] **Step 6 — Kiểm tra:** screenshot title/card tại1440x1000,390x844 và text có `Ắ Ề Ỡ Ự Đ`; xác nhận dấu không bị cắt và tuyết bám từng chữ. Kiểm tra console WebGL warnings/errors và reset/dispose giữa năm thiệp; render animation thật khi scene nền đang đứng yên.
- [ ] **Step 7 — Mốc lưu:** nếu có Git, `feat: add snow-covered shader headings`.

### Task 7: Noel bay ngang, camera và phiên bản reduced motion

**Files:** Create `src/finale.js`, `tests/finale.test.js`; copy Santa vào `public/models/pack01/Santa.obj`; use texture gốc tại `public/models/pack01/Textures/Textures_4.png`.

**Interfaces:** Produces `createFinale({world, reducedMotion}) -> {ready:Promise<void>, play({onComplete})->void, update(deltaSeconds)->boolean, resize()->void, dispose()}`. `play` idempotent; không tự mở thiệp hay đổi game state. Produces helpers `getFlightPose(progress, {camera, bounds}) -> {position:Vector3, rotation:Euler}` và `createFlightTimeline({reducedMotion,onComplete}) -> {start(),update(deltaSeconds),progress,finished}`. Unit test dùng camera/bounds Three.js thật và timeline thuần, không cần WebGL/model loading; browser kiểm tra model thật sau tích hợp.

- [ ] **Step 1 — Viết test:** play hai lần vẫn chỉ một chuyến/một onComplete; tiến độ âm hoặc >1 clamp hợp lý; kết thúc không phát callback lặp. Project vị trí Santa qua camera ở1440x1000 và390x844, ít nhất các mốc0,.25,.5,.75,1 nằm trong vùng khung đã đặt margin; kiểm tra bounds toàn model chứ không chỉ tâm. Reduced motion hoàn tất mà không chờ7 giây hay làm camera di chuyển.
- [ ] **Step 2 — Chạy RED:** `node --test tests/finale.test.js` trước logic play/path.
- [ ] **Step 3 — Chuẩn bị model:** copy Santa pack1, load OBJ + atlas gốc, dùng `fitModel` và material có màu/UV đúng. Chỉ tải một lần, có thể tải trước trong lúc tìm thiệp. Nếu lỗi, resolve nhánh dự phòng ở controller; không ngăn đọc đủ năm thiệp.
- [ ] **Step 4 — Dựng trình diễn:** khoảng1 giây chuyển camera về overview, rồi chuyến bay7 giây. Khóa controls cho cả phase flight. Dùng đường cong theo camera space bên trên mái nhà để luôn trong khung; resize tính lại khung/đường bay ở cùng normalized progress, không bắt đầu lại. Chuyển từ camera người chơi hiện tại, không giật về một pose không liên quan.
- [ ] **Step 5 — Hiệu ứng:** vệt sáng mềm và lượng hạt tuyết có giới hạn, tạo geometry/buffer trước và cập nhật thay vì spawn mesh mỗi frame. Không thêm model xe/tuần lộc, audio hoặc thoại. Reduced motion đặt Santa tĩnh trong overview và phát onComplete một lần; không camera tween/hạt bay.
- [ ] **Step 6 — Cleanup:** hết flight dừng emitter, xóa/hide Santa và trail khi đóng greeting, trả pose overview để người nhận ngắm tự do. Background tab không được làm animation treo; delta được kiểm soát, chạy tiếp khi quay lại. Nếu Santa tải lỗi, vẫn chuyển đến greeting với nội dung đầy đủ và notice tạm nếu cần.
- [ ] **Step 7 — Chạy GREEN:** `node --test tests/finale.test.js`; `npm test`. Kiểm tra render thật phần kết và resize bằng browser ở Task9.
- [ ] **Step 8 — Mốc lưu:** nếu có Git, `feat: add magical Santa finale`.

### Task 8: Kết nối toàn bộ luồng và xử lý lỗi tải

**Files:** Modify `src/main.js`, `index.html`; use modules Tasks1-7; update `tests/browser.mjs` happy path và lỗi.

**Interfaces:** Main sở hữu `state`, gọi `reduceGame` duy nhất trong `dispatch(event)`; side effects dựa vào chuyển phase, không dựa riêng `round`. Có thể đặt controller trong `main.js`; chưa cần module controller riêng nếu vẫn ngắn và rõ.

- [ ] **Step 1 — Browser RED luồng chính:** dùng năm click thật qua tọa độ quả từ anchors, không gọi reducer hoặc callback từ `page.evaluate`. Mỗi click phải mở nội dung tiếp theo; đóng mới kích hoạt mục tiêu mới; sau lần đóng thứ năm thấy flight rồi greeting. Chưa nối controller thì test phải fail tại ranh giới hành vi còn thiếu.
- [ ] **Step 2 — Khởi động:** world/content tải song song. Chỉ READY khi world, content và baubles sẵn sàng. Santa preload không chặn game; catch `finale.ready` ngay và giữ cờ unavailable. Nếu vào flight khi cờ này bật, không gọi play lỗi: chuyển sang FLIGHT_DONE đúng một lần qua cùng dispatch, vẫn hiện đầy đủ greeting. Notice/hint ban đầu chỉ hiện khi có thể chơi.
- [ ] **Step 3 — Bảng side effects:** searching -> controls bật, ornaments enabled, setTarget hiện tại; card -> controls tắt, ornaments disabled, showCard; flight -> khóa cả hai, showGreeting(canClose:false), play đúng một lần; greeting -> canClose:true, vẫn khóa camera; complete/error -> bỏ modal, ornaments disabled/targetnull, controls bật. Trong error hiện notice tạm, giữ cảnh; error của scene không giả vờ ready.
- [ ] **Step 4 — Callback:** SELECT chỉ đến từ ornament tap; closeCard/closeGreeting phát đúng event; onComplete từ finale phát FLIGHT_DONE. Dùng guard theo phase và một dispatch queue đồng bộ đơn giản để tránh callback stale sau close/resize. Không có localStorage/sessionStorage/cookie cho tiến độ.
- [ ] **Step 5 — Render scheduler:** world nhận hoạt động `finale` khi flight còn chạy; đăng ký `finale.update(deltaSeconds)` qua `world.onFrame`, dùng một loop với delta tính theo giây. Shader title có lifecycle riêng nhưng chỉ animate lúc cần. Không tạo hai loop điều khiển cùng camera; scene đứng yên vẫn render khi ornaments/material/resize/phase thay đổi.
- [ ] **Step 6 — Browser lỗi:** route content thành404, JSON parse lỗi, schema lỗi -> cảnh vẫn ready, controls còn dùng được, notice có hành động tải lại và tự hết. Route Santa thành404 -> vẫn đọc đủ năm thiệp và tới greeting, không chờ vô hạn hoặc uncaught rejection. Shader lỗi được test như nhánh đọc được, không bỏ qua lỗi runtime bất kỳ khác.
- [ ] **Step 7 — Kiểm tra lại toàn bộ:** `npm test`, `npm run build`, `npm run test:browser`. Xóa assertion cũ toàn trang không bao giờ có button/click inert; thay bằng không có game chrome thường trực trong searching/complete sau hint, và click sai không mở dialog.
- [ ] **Step 8 — Mốc lưu:** nếu có Git, `feat: integrate five-card Christmas experience`.

### Task 9: Nghiệm thu desktop/mobile, tài liệu và review cuối

**Files:** Modify `tests/browser.mjs`, `README.md`; create `docs/research/christmas-scene/game-verification.md` và screenshots có tên theo viewport/state.

**Interfaces:** Giữ `SITE_URL` trong browser runner. Tạo `tests/fixtures` JSON dài/lỗi nếu chưa có; không đưa global test hook hoặc API hoàn thành game vào production.

- [ ] **Step 1 — Bổ sung browser coverage:** full five-round flow, wrong tap, drag qua đáp án, pinch/multi-touch thật, pointercancel, click bị occlude, double-tap/close lặp, reload ở lượt3 bắt đầu lượt1, không phát flight khi thiệp5 chưa đóng, complete không mở lại game. Có ít nhất một lượt được tìm sau khi orbit, không chỉ năm điểm luôn thấy từ cùng góc.
- [ ] **Step 2 — Mobile/thay đổi viewport:**390x844 với touch enabled,360x640 và1440x1000; thêm1920x1080 kiểm tra rộng. Rotate trong card và flight. Lưu screenshot searching, card với title tuyết, Santa ở giữa đường bay, greeting và complete; vùng chạm không bị dialog/heading chặn khi searching.
- [ ] **Step 3 — Reduced motion và accessibility:** context `reducedMotion:'reduce'`, hoàn thành đủ game, không animation camera/hạt, greeting vẫn đóng được. Kiểm tra focus trap, Escape, tên accessible của thiệp và nội dung thay thế cho title shader. Không thêm menu thường trực; phạm vi kiểm tra bàn phím ở bước này là thiệp, lời chúc và trả focus về canvas như spec đã chốt.
- [ ] **Step 4 — Test sản phẩm đã build:** `npm test`; `npm run build`; terminal riêng `npm run preview`; PowerShell `$env:SITE_URL='http://127.0.0.1:4173'; npm run test:browser`. Kỳ vọng exit0; happy path không lỗi tải asset, shader compilation, uncaught exception hoặc horizontal overflow. Với test cố ý gây lỗi font/JSON/Santa/shader, chỉ chấp nhận lỗi đã dự kiến cho đúng scenario và phải chứng minh fallback hoạt động; lỗi không dự kiến vẫn fail. Ghi warning bundle-size hiện có của Three.js như giới hạn, không che bằng tăng threshold tùy tiện.
- [ ] **Step 5 — Tài liệu thật:** README chỉ nơi sửa `public/content/christmas.json`, schema, đúng năm thiệp, reload reset, chỉ dùng pack1, các lệnh chạy và kiểm thử. Ghi `node tests/cards.browser.mjs` là component-browser suite cần dev server; không dùng harness này làm production page. `game-verification.md` ghi checks đã chạy, screenshot, thiết bị/browser thực tế và giới hạn; không gọi pixel-perfect hoặc đã benchmark điện thoại thật nếu chưa làm.
- [ ] **Step 6 — Review:** dùng requesting-code-review để kiểm tra toàn bộ phần thay đổi; xử lý lỗi quan trọng rồi chỉ chạy lại kiểm thử liên quan và build nếu code đổi. Không xin merge/deploy vì chưa có yêu cầu đó.
- [ ] **Step 7 — Mốc lưu:** nếu có Git, `test: verify Christmas game and document content editing`. Bàn giao preview, đường dẫn JSON, screenshot và giới hạn còn lại.

## Thứ tự và phụ thuộc

`1(content) + 2(world/layout) + 3(state) -> 4(baubles) -> 5(cards) -> 6(snow text) -> 7(finale) -> 8(integration) -> 9(verification)`.

Tasks1-3 có thể chuẩn bị độc lập, nhưng toàn bộ phần còn lại chia sẻ world, input và phase. Đề xuất triển khai **Native**: một người triển khai theo task, một reviewer độc lập ở cuối; ít chuyển giao interface và dễ chỉnh cảm giác màu/camera/thiệp xuyên suốt. Có thể chọn Subagent-driven nếu muốn mỗi task có review riêng và chấp nhận thêm chi phí ngữ cảnh.

## Tự rà soát kế hoạch

- Spec coverage: JSON/placeholder ->1; pack1/cây chính ->2; năm lượt/không lưu ->3; hue/tap/che khuất ->4; thiệp/tối giản ->5; snowy shader/tiếng Việt ->6; Noel/reduced motion ->7; lỗi tải/render/khóa điều khiển ->8; nghiệm thu ->9.
- Tên API, event và phase dùng thống nhất ở contract và các task; chỉ reducer đổi state, chỉ controller phát side effect.
- Năm nhóm Review Focus đều có chủ sở hữu và bước kiểm thử cụ thể; không để thành ghi chú “xử lý edge cases”.
- Các điểm cần đánh giá trực quan được giao deliverable screenshot và tiêu chí rõ, không thay bằng test source text hoặc đoán từ tên mesh.
- Không task nào yêu cầu dựng lại thế giới, thêm backend hoặc chỉnh các asset gốc.

## Điểm bàn giao trước khi thực thi

- Người dùng đọc plan và chọn Native hoặc Subagent-driven.
- Nội dung cá nhân có thể cung cấp sau; placeholder không chặn bản xem thử.
- Hình thức UI đã được đồng ý tạm thời; bản xem thiệp đầu tiên là mốc phản hồi thị giác, không được coi là đã duyệt mỹ thuật cuối.
- Root hiện không có Git: không tự chạy các lệnh commit/worktree được ghi có điều kiện trong plan.
