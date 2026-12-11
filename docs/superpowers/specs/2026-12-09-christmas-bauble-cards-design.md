# Thiết kế: Năm quả châu và lời chúc Giáng sinh

Ngày: 2026-12-09. Trạng thái: bản đề xuất, chờ người dùng duyệt. Chỉ là thiết kế; chưa triển khai trò chơi.

## Ý định

Một món quà Giáng sinh tương tác dành riêng cho một người. Người nhận tìm quả châu khác sắc độ trên cây thông để lần lượt mở năm tấm thiệp do chủ website viết. Sau thiệp cuối, ông già Noel bay ngang và chúc mừng. Không có mục tiêu thi đua, tính giờ hay hình phạt.

## Bối cảnh và giới hạn

Ứng dụng hiện tại dùng Vite, Three.js, OBJLoader, MTLLoader và OrbitControls. Cảnh là môi trường đã lắp sẵn trong Christmas Pack 1, với vật liệu và texture gốc. Chỉ dùng các model từ pack 1; bảo toàn các thư mục asset gốc và bố cục môi trường ở mức có thể. Không đưa pack 2 trở lại.

Giữ thao tác drag để xoay và scroll/pinch để zoom. Không thêm bảng điều khiển, điểm số, bộ đếm hoặc menu thường trực. Người dùng tạm đồng ý với hướng giao diện tối giản, nên hình thức thị giác của thiệp còn có thể điều chỉnh trong lần xem thử.

Không lưu tiến độ, không tài khoản, không backend, không ghi JSON từ trình duyệt. Tải lại trang bắt đầu từ lượt một. JSON là nguồn nội dung, không phải nơi lưu trạng thái chơi.

## Các quyết định người dùng đã chốt

- Một người nhận; dữ liệu nội dung lưu đơn giản bằng JSON.
- Năm lượt, năm quả châu, năm tấm thiệp; mở thiệp theo thứ tự.
- Mỗi lượt chỉ một quả là mục tiêu. Cách nhận ra giống trò tìm màu hue: một quả có sắc độ hơi khác hoặc sáng hơn, không phải nhấp nháy lộ rõ.
- Khó nhẹ, ổn định, không tăng độ khó; không tính giờ, không phạt chạm nhầm.
- Chọn cây thông lớn nhất và nhiều màu sắc nhất trong cảnh làm cây chơi chính; không mặc định cây bên trái cửa.
- Thiệp ở giữa màn hình, cảnh phía sau mờ nhẹ. Khi thiệp mở, tạm dừng xoay/zoom. Đóng thiệp mới bắt đầu lượt tiếp theo.
- Tiêu đề thiệp và lời chúc cuối có hiệu ứng chữ phủ tuyết; nội dung dài giữ rõ, dễ đọc.
- Sau khi đóng thiệp thứ năm, camera chuyển nhẹ sang góc bao quát và Noel bay phía trên ngôi nhà bằng phép thuật, dùng model pack 1 với vệt sáng và bụi tuyết.
- Lời chúc cuối do chủ website viết trong JSON; giữ trên màn hình để đọc. Đóng lời chúc trở lại ngắm cảnh tự do.

## Hướng triển khai được đề xuất

1. **Cảnh Three.js + nội dung thiệp HTML + tiêu đề shader:** giữ model và tương tác trong cảnh; HTML xử lý lời nhắn dài, xuống dòng, focus, nút đóng và cuộn trên điện thoại. Tiêu đề và lời chúc cuối được render vào texture chữ với nền trong suốt, rồi áp dụng shader tuyết. Đây là lựa chọn của người triển khai, phù hợp với thiệp giữa màn hình đã chốt.
2. **Toàn bộ thiệp là chữ/mesh trong Three.js:** đồng nhất không gian 3D nhưng tăng công xử lý bố cục, chữ tiếng Việt, nội dung dài và accessibility; không đem lại lợi ích tương xứng cho tấm thiệp nhìn thẳng giữa màn hình.

Ưu tiên phương án 1. Không cần thay framework, thêm hệ quản trị nội dung hay thư viện game.

## Trình tự trải nghiệm

`Tải cảnh -> hướng dẫn ngắn -> tìm 1 -> đọc thiệp 1 -> ... -> tìm 5 -> đọc thiệp 5 -> đóng thiệp -> Noel bay -> lời chúc cuối -> ngắm cảnh`

Hướng dẫn ngắn lúc bắt đầu cho biết tìm quả châu khác sắc độ và cách xoay/zoom; tự biến mất, không yêu cầu một menu bắt đầu. Chỉ cho phép tìm sau khi model, vật liệu và các quả châu đã sẵn sàng.

Khi tìm: chỉ một mục tiêu đang hoạt động, sai mục tiêu hoặc chạm cảnh không gây mất lượt hay hiện thông báo lỗi. Phân biệt tap với drag để tránh mở thiệp khi đang xoay. Kiểm tra che khuất để không chọn xuyên qua nhà, cây hoặc quả khác.

Khi tìm đúng: tắt tương tác cảnh, mở đúng tấm thiệp của lượt hiện tại. Không cho mở lặp thiệp, nhảy lượt hoặc kích hoạt phần kết nhiều lần do chạm nhanh.

Khi đóng thiệp 1-4: kích hoạt mục tiêu tiếp theo và trả điều khiển camera. Khi đóng thiệp 5: bắt đầu phần kết đúng một lần. Khi phần kết hoàn tất: giữ lời chúc cuối cho tới khi người nhận đóng; sau đó chỉ còn cảnh và orbit/zoom. Không tự khởi động lại trò chơi hay mở lại thiệp khi chạm các quả đã hoàn thành.

## Cây thông và bài toán màu

Xác định cây thông lớn nhất, nhiều màu sắc nhất từ model/cảnh thực tế trước khi gắn năm vị trí chơi. Nếu cây được chọn nằm trong nhóm mesh lớn, tách hoặc gắn anchor ở mức cần thiết mà vẫn giữ vật liệu các phần khác.

Năm quả chơi phải thấy được ở khoảng cách zoom thực tế, đủ lớn để chạm trên điện thoại, bố trí để tìm được bằng phạm vi orbit hiện tại. Không đặt mục tiêu ở sau nhà hoặc nơi camera bị giới hạn không thể nhìn tới. Không biến các quả trang trí thông thường khác thành mục tiêu.

Trong mỗi lượt, các quả chơi có cùng màu cơ sở, chỉ quả mục tiêu khác sắc độ. Dùng màu hoặc shader riêng cho các quả chơi để ánh sáng và bóng đổ không làm một quả thường trông như đáp án. Phần trang trí còn lại của cây vẫn nhiều màu sắc. Chênh lệch màu ổn định qua năm lượt, xác nhận bằng bản xem desktop/mobile thay vì chỉ dùng một con số màu.

Lựa chọn nhỏ của người triển khai: quả đã tìm trở về màu cơ sở và không hoạt động; cả năm vị trí còn hiện diện để giữ nguyên mật độ trang trí. Thứ tự năm mục tiêu cố định, không lặp, dễ liên kết với JSON và kiểm tra. Không có thông tin màu thiết yếu chỉ được phân biệt bởi hiệu ứng nhấp nháy.

## Thiệp và chữ phủ tuyết

Một lớp thiệp tạm thời giữa viewport, vừa chiều rộng điện thoại, có cuộn khi nội dung dài; cảnh phía sau giảm nét và độ nổi bật. Một nút đóng rõ ràng; Escape cũng đóng thiệp. Focus nằm trong thiệp khi mở, rồi trở về điểm hợp lý khi đóng. Lời nhắn hiển thị dạng văn bản, không thực thi HTML trong JSON.

Bố cục sơ bộ: `tiêu đề phủ tuyết -> lời nhắn -> nút đóng`. Không bổ sung điểm hoặc nút sang thiệp kế tiếp; đóng thiệp mới trở lại vòng tìm.

Hiệu ứng chữ: tuyết trắng bám mép trên các chữ, sắc lạnh nhẹ; có thể rơi vài hạt trong lúc chữ xuất hiện rồi dừng để đọc. Shader phải dựa vào hình dạng chữ để tuyết bám theo chữ, không chỉ phủ một dải ngang toàn khung. Dùng font có đủ dấu tiếng Việt và kiểm tra các dấu không bị cắt, chữ không mờ hoặc chói. Chữ shader không cần độ dày 3D.

Tiêu đề có bản văn bản tương đương cho trình đọc màn hình; lời nhắn dài là HTML. Khi WebGL text gặp lỗi, giữ được tiêu đề dạng chữ thường và nút đóng. Với reduced motion: giữ diện mạo tuyết tĩnh, bỏ hạt rơi và chuyển động camera; phần kết dùng Noel xuất hiện tĩnh cùng lời chúc để không chặn kết thúc.

## Phần kết Noel

Dùng Santa từ pack 1. Không thêm xe trượt tuyết, tuần lộc hoặc model bên ngoài. Camera về góc bao quát trước chuyến bay; khóa thao tác camera trong cảnh kết để không bỏ lỡ Noel. Hướng bay, đường cong, thời lượng khoảng 6-8 giây và cường độ hiệu ứng là lựa chọn người triển khai, cần kiểm tra ở cả hai tỷ lệ màn hình. Đường bay phải nằm trong viewport ở desktop/mobile.

Lời chúc phủ tuyết xuất hiện trong phần kết và giữ lại sau khi Noel bay qua. Chỉ hiện nút đóng khi phần bay xong; sau khi đóng, trả orbit/zoom. Không tự thêm nhạc hoặc tiếng nói: đây không phải phạm vi đã chốt.

## JSON và nội dung

Đề xuất một file `public/content/christmas.json` gồm đúng năm mục theo thứ tự, mỗi mục có ID, tiêu đề và lời nhắn; một mục finale có tiêu đề và lời chúc cuối. ID mục tiêu liên kết rõ ràng với từng lượt.

Nội dung cụ thể chưa được cung cấp. Người triển khai dùng placeholder rõ ràng trong bản xem thử, không tự viết lời nhắn cá nhân như thể đã được chủ website duyệt. Chủ website có thể điền JSON sau, không cần dựng giao diện biên tập.

Kiểm tra JSON trước khi kích hoạt game: đúng năm mục, ID không trùng, chuỗi cần thiết không rỗng. Nếu tải hoặc dữ liệu lỗi, giữ cảnh để ngắm và hiển thị thông báo tạm thời cùng cách tải lại; không để game kẹt giữa lượt hoặc chạy phần kết giả.

## Phạm vi không làm

Không bảng điểm, thời gian, tăng độ khó, tài khoản, lưu tiến độ, nhiều người nhận, trình soạn nội dung, phát lại thiệp hoặc phần kết qua menu, âm thanh, model ngoài pack 1. Không thiết kế lại toàn bộ thế giới trong bước này.

## Kiểm tra nghiệm thu

- Chỉ có một đáp án mỗi lượt; năm đáp án khác nhau; thiệp theo thứ tự JSON.
- Chạm sai không phạt, drag/pinch không bị nhận thành tìm đúng, không xuyên vật che khuất.
- Năm lượt phải hoàn thành được trên desktop/mobile với giới hạn camera hiện tại.
- Đóng thiệp mới sang lượt; phần kết chỉ chạy sau khi đóng thiệp năm, chỉ một lần.
- Không có UI thường trực; thiệp đọc và đóng được trên màn hình nhỏ, nội dung dài và tiếng Việt có dấu không bị cắt.
- Sau phần kết và khi tải lại trang, trạng thái đúng với các quy tắc ở trên.
- Shader tuyết bám vào chữ, có chữ thay thế khi cần, reduced motion không làm luồng bị kẹt.
- Cảnh kết nằm trong khung ở desktop/mobile; không lỗi runtime, thiếu asset hoặc shader compilation; production build thành công.

## Còn lại cho người triển khai

Chọn chính xác nhóm mesh/anchor của cây theo cảnh thật; bố trí năm quả và kích thước vùng chạm; màu cơ sở và mức chênh lệch dễ nhìn; font, màu thiệp, texture mask và chi tiết shader; đường bay và easing; cấu trúc module, kiểm thử và tối ưu render. Các lựa chọn này phải phục vụ hành vi đã chốt, không mở rộng tính năng.

## Kiểm tra bản thiết kế

Một lượt đọc độc lập theo góc nhìn người triển khai không tìm thấy quyết định quan trọng nào còn thiếu để lập kế hoạch. Bản thiết kế vẫn chờ người dùng duyệt.

