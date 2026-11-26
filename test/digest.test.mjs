import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, anonymize, summarize } from "../digest.mjs";

const load = (f) => parse(readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8"));

for (const f of ["mobile.txt", "pc.txt"]) {
  test(`${f}: 여러 줄 메시지는 한 발언으로 묶인다`, () => {
    const m = load(f).find((x) => x.text.includes("링크는 아래에"));
    assert.equal(m.name, "김하나");
    assert.equal(m.text, "오늘 자료를 공유합니다.\n링크는 아래에 있습니다.\n꼭 확인해 주세요.");
  });
  test(`${f}: 입장, 퇴장 줄은 빠진다`, () => {
    const all = load(f);
    assert.equal(all.length, 7);
    assert.ok(!all.some((x) => /들어왔습니다|나갔습니다/.test(x.text)));
  });
  test(`${f}: 실명 가리기`, () => {
    const { msgs } = anonymize(load(f));
    const dump = JSON.stringify(msgs);
    for (const n of ["김하나", "이둘", "박셋"]) assert.ok(!dump.includes(n), n);
    assert.ok(dump.includes("@참가자A"));
  });
  test(`${f}: 발언자별 수`, () => {
    const s = summarize(load(f), { operators: ["김하나"] });
    assert.deepEqual([...s.bySpeaker].map(([k, v]) => [k, v.n, v.media]), [["김하나", 3, 0], ["이둘", 2, 0], ["박셋", 1, 1]]);
  });
}
test("두 형식의 결과가 같다", () => {
  assert.deepEqual(load("mobile.txt"), load("pc.txt"));
});
