# Thung Lũng Nắng Xanh 3D

**Thung Lũng Nắng Xanh 3D** là một thế giới mô phỏng xã hội tự trị mang phong cách **Solarpunk 3D** chạy trực tiếp trên trình duyệt. Người dùng đóng vai **người quan sát thuần túy**: cư dân trong thung lũng không hề biết mình đang sống trong thế giới giả lập — họ tự do làm việc, ăn ngủ, mơ mộng, yêu đương, tranh luận, tự bầu ra chính quyền và tự ban hành luật lệ để cùng nhau chung sống.

---

## Tính năng nổi bật

### 1. Thế giới Solarpunk 3D sống động (Three.js + WebGL)
- **Kiến trúc Solarpunk đa dạng**:
  - **Cụm nhà ở bản địa**: Nhà đồi cỏ kiểu Hobbit cửa tròn, nhà gỗ 2 tầng có ban công hoa, nhà tháp kính đón nắng có chong chóng gió, nhà sàn ven sông mái hai tầng, tiệm bánh thủ công có lò nướng ngoài trời, biệt thự giàn pin mặt trời.
  - **4 công trình sinh học độc lập (`buildSolarpunkResidences`)**: Biệt thự vườn trên mái tích hợp pin mặt trời, Nhà kén sinh học khung tre uốn cong, Nhà hoa sen thu nước mưa gắn cánh pin quang điện, và Tháp sinh thái ban công vườn xoắn ốc kèm tuabin gió siêu nhỏ.
  - **Công trình công cộng**: Quảng Trường Hội Đồng & Hòm Phiếu, Viện Sáng Chế Năng Lượng, Vườn Sinh Thái & Nhà Kính, Trường Học Rừng, Trạm Y Tế Thảo Mộc, Trạm Hòa Giải, Hải Đăng bờ vịnh và Guồng nước ven sông.
- **Đồ họa & Hiệu ứng ánh sáng**:
  - Chu kỳ **Ngày / Đêm** & **4 mùa (Xuân · Hạ · Thu · Đông)** với bầu trời shader chuyển sắc, bản đồ đổ bóng mềm (`PCFSoftShadowMap` 2048px) và ánh sáng môi trường `RoomEnvironment`.
  - Hiệu ứng **UnrealBloom** cho nguồn sáng Solarpunk, đèn lồng đom đóm và cửa sổ ấm về đêm (tự động tắt khi chạy phần mềm/software WebGL để giữ FPS mượt).
  - **Vertex Shader gió** giúp cây lá rộng, thông núi, hoa dại và bụi cỏ đung đưa theo cường độ thời tiết (**Nắng · Mưa · Tuyết rơi · Sương mù dày**).
  - Hệ sinh thái sống động: đàn cừu gặm cỏ, đàn gà vườn, chó mèo thú cưng, chim bay, bướm, đom đóm, khói ống khói và thuyền buồm trên vịnh.

### 2. Cư dân có cá tính, niềm tin & đời sống chân thực
Mỗi cư dân là một cá thể độc lập với:
- **Tính cách riêng** và **La bàn 5 giá trị sống**: *Sinh thái · Sáng chế · Văn hóa · An sinh · Giao thương*.
- **Đời sống thường nhật**: Ăn uống (trả bằng **Đồng Nắng** tại Chợ hoặc nhận bữa cơm miễn phí từ **Kho Chung 20%** khi khó khăn), ngủ đêm trong tổ ấm riêng, ghi lại **giấc mơ**, nuôi **thú cưng (chó/mèo)**, trải qua ngày may mắn/bất hạnh và **thương tiếc** khi bậc cao niên qua đời.
- **Niềm tin & Truyền thuyết nguồn gốc**: Mỗi người mang một tín ngưỡng tự nhiên hoặc triết lý nhân bản riêng (*Tín ngưỡng Ánh Nắng & Rừng Xanh*, *Thờ Thần Sông & Tổ Tiên*, *Triết lý Đom Đóm*, *Lý trí Tự do & Khoa học*...) cùng truyền thuyết dân gian về nguồn gốc tổ tiên — hoàn toàn tự nhiên như một cộng đồng có thật.
- **Khuôn mặt 3D biểu cảm**: Mỗi cư dân có mắt, lông mày, mũi, má hồng, nụ cười 3D và kiểu tóc/mũ rơm đa dạng.

### 3. Dân chủ tự trị & Chính quyền tự bầu
- Cư dân từ 15 tuổi tự đi bỏ phiếu theo ý chí cá nhân tại **Hòm Phiếu Quảng Trường**.
- Luân phiên tự bầu **5 chức danh điều hành**:
  1. **Thị Trưởng Thung Lũng**
  2. **Trưởng Ban Giữ Trật Tự**
  3. **Trưởng Ban Giáo Dục**
  4. **Bác Sĩ Trưởng**
  5. **Ủy Viên Nhà Nước**
- Đề xuất và thực thi các đạo luật cộng đồng (*Kho Chung 20%*, *Vườn Cây Ăn Trái Ven Sông*, *Lễ Hội Đom Đóm*, *Giờ Yên Tĩnh sau 22:00*, *Quỹ Trà Thảo Mộc Miễn Phí*...).
- Hệ thống **thông báo góc màn hình** cập nhật ngay khi có kết quả bầu cử hoặc đạo luật mới.

### 4. Mô phỏng Quan hệ Xã hội & Drama (`Bảng Tin Xã Hội`)
- Hệ thống độ thiện cảm từng cặp (`relationships: -100..+100`) dựa trên độ tương đồng giá trị sống.
- Tự phát sinh **hẹn hò → kết hôn → sinh con**, **giận dỗi → chia tay / ly hôn**, **xung đột quan điểm (drama bầu cử, giá chợ, hàng xóm, tranh luận tín ngưỡng)**, **sẻ chia giữa người sung túc và người khó khăn**, và **hòa giải** bởi Trưởng Ban Giữ Trật Tự hoặc tự bắt tay làm hòa.
- Theo dõi trực tiếp trong **Bảng Quan Sát → Pháp Luật → Bảng Tin Xã Hội · Tình Cảm & Drama** (có bộ lọc *Tất cả / Tình cảm / Drama & Hòa giải*).

### 5. Thống kê, Âm thanh & Lưu trữ
- **Biểu đồ D3.js thời gian thực**: Theo dõi Dân số, Hạnh phúc, Thượng tôn pháp luật và Hòa điệu cộng đồng.
- **Âm thanh môi trường WebAudio 100% thủ tục**: Tiếng gió, mưa, chim hót, dế đêm và chuông kiểm phiếu.
- **Lưu trữ đa tầng (không lo mất trí nhớ khi reset server)**:
  - **Tự động lưu cục bộ (`localStorage`)**: Trạng thái thế giới, ký ức cư dân, quan hệ và luật lệ tự động lưu mỗi 12 giây và trước khi đóng trang — khởi động lại server hay tải lại trình duyệt vẫn tiếp tục mạch sống cũ.
  - **Cloud SQL (PostgreSQL) & Firebase Auth**: Lưu nhiều bản chụp thế giới vĩnh viễn và lưu trữ biên bản bầu cử trên đám mây.
  - **Google Drive OAuth**: Xuất/nhập bản sao lưu JSON trực tiếp về Drive cá nhân.
- **Xưởng AI (Gemini)**: Phác họa ký họa Solarpunk hoặc đọc bản tin tường thuật thung lũng theo dữ liệu thực tế.

---

## Công nghệ sử dụng

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons
- **Đồ họa 3D**: Three.js (`OrbitControls`, `RoomEnvironment`, `EffectComposer`, `UnrealBloomPass`, Custom GLSL Shaders)
- **Biểu đồ**: D3.js v7
- **Backend**: Node.js, Express (`server.ts`), Drizzle ORM + PostgreSQL (`pg`)
- **Xác thực & Tích hợp**: Firebase Auth, Firebase Admin, Google Drive OAuth, `@google/genai`

---

## Cấu trúc dự án

```text
├── server.ts                       # Express server + API (/api/snapshots, /api/ballots, /api/notes, Gemini)
├── src/
│   ├── App.tsx                     # Giao diện chính, HUD, auto-persistence (localStorage)
│   ├── sim/
│   │   ├── types.ts                # Kiểu dữ liệu cư dân, quan hệ xã hội, bầu cử, pháp luật
│   │   └── engine.ts               # Bộ máy mô phỏng ý chí tự do, kinh tế, tình cảm, drama & bầu cử
│   ├── three/
│   │   ├── ValleyScene.ts          # ValleySceneController (3D, Bloom, gió, thời tiết, nhà Solarpunk)
│   │   ├── architecturalModels.ts  # Mô hình kiến trúc địa danh & nhân vật 3D có khuôn mặt
│   │   └── proceduralTextures.ts   # Sinh texture 2D Canvas hoàn toàn bằng mã nguồn
│   ├── audio/
│   │   └── ValleyAudio.ts          # Bộ tổng hợp âm thanh thiên nhiên WebAudio
│   ├── components/
│   │   ├── BallotTab.tsx           # Hòm Phiếu & lịch sử bầu cử
│   │   ├── CitizenTab.tsx          # Hồ sơ cư dân (tính cách, giấc mơ, tài chính, niềm tin, thú cưng)
│   │   ├── SocietyTab.tsx          # Bảng Tin Xã Hội (Tình cảm & Drama), Chính quyền & Pháp luật
│   │   ├── StatsTab.tsx            # Biểu đồ thống kê D3.js
│   │   ├── CloudNotesTab.tsx       # Lưu trữ Cloud SQL & Google Drive
│   │   ├── StudioTab.tsx           # Xưởng sáng tạo Gemini AI
│   │   ├── SpeechOverlay.tsx       # Bảng thoại & thẻ định danh 60 FPS
│   │   └── CivicEventToasts.tsx    # Thông báo góc màn hình sự kiện chính trị/pháp luật
│   └── db/
│       └── schema.ts               # Lược đồ PostgreSQL Drizzle ORM
└── .env.example                    # Mẫu biến môi trường
```

---

## Cài đặt & Chạy cục bộ

### 1. Yêu cầu môi trường
- Node.js `>= 20`
- npm `>= 10`

### 2. Cài đặt thư viện
```bash
npm install
```

### 3. Cấu hình biến môi trường
Sao chép file mẫu `.env.example` thành `.env` và điền thông tin (tùy chọn cho các tính năng AI/Cloud):
```bash
cp .env.example .env
```
Các biến chính:
- `GEMINI_API_KEY`: Dùng cho các tính năng tạo tranh/tường thuật trong tab **Xưởng AI**.
- `APP_URL`: URL triển khai ứng dụng (dùng cho OAuth/API).
- `DATABASE_URL` *(tùy chọn)*: Kết nối PostgreSQL để lưu bản chụp thế giới & biên bản bầu cử lâu dài.

### 4. Khởi chạy chế độ phát triển
```bash
npm run dev
```
Mở trình duyệt tại `http://localhost:3000`.

### 5. Kiểm tra kiểu & Build sản phẩm
```bash
npm run lint
npm run build
```

---

## Lưu ý về trí nhớ cư dân khi khởi động lại Server

- **Mặc định trên trình duyệt**: Ứng dụng tự động lưu toàn bộ thế giới (ký ức từng cư dân, tình cảm, hôn nhân, drama, luật đã ban hành, tài sản Đồng Nắng) vào `localStorage` của trình duyệt mỗi **12 giây** và khi đóng tab. Do đó, **khi bạn khởi động lại server phát triển hoặc tải lại trang, cư dân KHÔNG bị mất trí nhớ**.
- **Lưu trữ dài hạn nhiều thiết bị**: Đăng nhập trong tab **Lưu Trữ** để sao lưu các bản chụp (Snapshot) lên cơ sở dữ liệu **PostgreSQL** hoặc xuất file về **Google Drive**.
- **Muốn bắt đầu một thung lũng hoàn toàn mới**: Xóa khóa `valley_world_autosave_v2` trong `localStorage` của trình duyệt rồi tải lại trang.
