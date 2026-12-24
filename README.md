# Few-shot Rule Adaptation Demo

เว็บเดโมหน้าเดียวสำหรับงานสัมภาษณ์แนว Board Game Variants / Few-shot Adaptation

คนดูสลับกฎ Connect-4 ได้ทันที แล้วเห็นว่า AI คิดและอัปเดตสมมติฐานอย่างไร

## สิ่งที่โชว์บนหน้าจอ

1. **Rule Switcher** — เรียง 4 ชนะ, สี่เหลี่ยม 2×2 ชนะ, Misère
2. **Live Game Board** — คุณ vs AI หรือ AI vs AI
3. **Thinking / Hypothesis Log** — ความมั่นใจของสมมติฐานหลังแต่ละตา
4. **Before vs After** — เทียบ Baseline ที่ยึดกฎเดิม กับ Adaptive Agent

อัลกอริทึมรันในเบราว์เซอร์ด้วย TypeScript (MCTS + Bayesian hypothesis update) จึงไม่ต้องมี backend

## รันในเครื่อง

```bash
npm install
npm run dev
```

เปิด [http://localhost:3000](http://localhost:3000)

## Deploy

โปรเจกต์นี้เป็น Next.js พร้อมขึ้น Vercel ได้ทันที
