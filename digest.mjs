#!/usr/bin/env node
// 카카오톡 대화 내보내기 txt를 읽어 발언자별 수, 날짜별 흐름, 운영자 인용, 할 일 표로 정리한다.
// 의존성 없음. 사용법은 README.md 참고.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { basename, join } from "node:path";

const DAYS = "월화수목금토일";
const BRACKET = /^\[(.+?)\] \[(오전|오후) (\d{1,2}):(\d{2})\] ?(.*)$/;
const COMMA = /^(\d{4})년 (\d{1,2})월 (\d{1,2})일 (오전|오후) (\d{1,2}):(\d{2}), (.*)$/;
const DOTTED = /^(\d{4})\. (\d{1,2})\. (\d{1,2})\. (오전|오후) (\d{1,2}):(\d{2}), (.*)$/;
const DATE_LINE = /^(?:-{3,} )?(\d{4})년 (\d{1,2})월 (\d{1,2})일(?: [월화수목금토일]요일)?(?: -{3,})?$/;
const SYSTEM = /(님이 (들어왔습니다|나갔습니다)\.?$|님을 초대했습니다\.?$|님이 .+님을 초대했습니다\.?$|님을 내보냈습니다\.?$|채팅방 관리자가 메시지를 가렸습니다\.?$|오픈채팅봇)/;
const MEDIA = /^(사진|동영상|이모티콘|사진 \d+장|삭제된 메시지입니다\.?|파일: .*|보이스톡 .*|음성메시지)$/;
const TODO = /(해 ?주세요|해 ?주시기|부탁(드립니다|드려요|해요)|까지|마감|제출|공지|필수|숙제|과제|잊지|꼭 |확인 ?바랍니다|확인해 ?주)/;

export function parse(text) {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  const msgs = [];
  let date = null;
  let cur = null;
  const push = (m) => { cur = m; msgs.push(m); };
  const hm = (ap, h, mi) => {
    let hh = Number(h) % 12;
    if (ap === "오후") hh += 12;
    return `${String(hh).padStart(2, "0")}:${mi}`;
  };
  const ymd = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  for (const line of lines) {
    let m;
    if ((m = line.match(DATE_LINE))) { date = ymd(m[1], m[2], m[3]); cur = null; continue; }
    if ((m = line.match(BRACKET))) {
      push({ date, time: hm(m[2], m[3], m[4]), name: m[1], text: m[5] });
      continue;
    }
    if ((m = line.match(COMMA) || line.match(DOTTED))) {
      const d = ymd(m[1], m[2], m[3]);
      date = d;
      const rest = m[7];
      const i = rest.indexOf(" : ");
      if (i < 0) { cur = null; continue; } // 입장, 퇴장 같은 시스템 줄
      push({ date: d, time: hm(m[4], m[5], m[6]), name: rest.slice(0, i), text: rest.slice(i + 3) });
      continue;
    }
    if (!line.trim()) { if (cur) cur.text += "\n"; continue; }
    if (SYSTEM.test(line) && line.length < 80) { cur = null; continue; }
    if (cur) cur.text += "\n" + line; // 여러 줄 메시지는 앞 발언에 붙인다
  }
  for (const x of msgs) x.text = x.text.replace(/\n+$/g, "").replace(/\n{2,}/g, "\n");
  return msgs.filter((x) => x.date);
}

export function anonymize(msgs) {
  const map = new Map();
  const label = (n) => {
    if (!map.has(n)) {
      const i = map.size;
      map.set(n, `참가자${i < 26 ? String.fromCharCode(65 + i) : i + 1}`);
    }
    return map.get(n);
  };
  for (const m of msgs) label(m.name);
  const names = [...map.keys()].sort((a, b) => b.length - a.length);
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = names.length ? new RegExp(`@(${names.map(esc).join("|")})`, "g") : null;
  const out = msgs.map((m) => ({
    ...m,
    name: map.get(m.name),
    text: re ? m.text.replace(re, (_, n) => "@" + map.get(n)) : m.text,
  }));
  return { msgs: out, map };
}

const isMedia = (t) => MEDIA.test(t.trim());
const oneLine = (t, n = 120) => { const s = t.replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n) + "…" : s; };
const dow = (d) => DAYS[(new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7];

export function summarize(msgs, { operators = [], quotes = 10 } = {}) {
  const bySpeaker = new Map();
  const byDate = new Map();
  for (const m of msgs) {
    const s = bySpeaker.get(m.name) || { n: 0, media: 0, chars: 0 };
    if (isMedia(m.text)) s.media++; else { s.n++; s.chars += m.text.length; }
    bySpeaker.set(m.name, s);
    const d = byDate.get(m.date) || { n: 0, who: new Set() };
    d.n++; d.who.add(m.name);
    byDate.set(m.date, d);
  }
  const text = msgs.filter((m) => !isMedia(m.text));
  const opSet = new Set(operators);
  const opMsgs = text.filter((m) => opSet.has(m.name));
  const quoted = [...opMsgs].sort((a, b) => b.text.length - a.text.length).slice(0, quotes).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const todos = text.filter((m) => opSet.has(m.name) ? TODO.test(m.text) : false);
  return { bySpeaker, byDate, quoted, todos, opCount: opMsgs.length, total: msgs.length, textCount: text.length };
}

export function render(msgs, sum, { title = "", operators = [] } = {}) {
  const L = [];
  const dates = [...sum.byDate.keys()].sort();
  L.push(`# 카톡 대화 정리${title ? `: ${title}` : ""}`, "");
  L.push(`- 기간: ${dates[0] ?? "미확인"} ~ ${dates[dates.length - 1] ?? "미확인"} (${dates.length}일)`);
  L.push(`- 전체 ${sum.total}건, 글 ${sum.textCount}건, 사진 등 ${sum.total - sum.textCount}건`, "");
  L.push("## 발언자별", "", "| 발언자 | 글 | 사진 등 | 글자 수 |", "|---|---:|---:|---:|");
  [...sum.bySpeaker].sort((a, b) => b[1].n - a[1].n).forEach(([k, v]) => L.push(`| ${k} | ${v.n} | ${v.media} | ${v.chars} |`));
  L.push("", "## 날짜별 흐름", "", "| 날짜 | 요일 | 건수 | 발언자 수 |", "|---|---|---:|---:|");
  [...sum.byDate].sort().forEach(([k, v]) => L.push(`| ${k} | ${dow(k)} | ${v.n} | ${v.who.size} |`));
  L.push("", "## 운영자 발언 인용", "");
  if (!operators.length) L.push("운영자를 지정하지 않았습니다. `--operator 이름`으로 지정하세요.");
  else if (!sum.quoted.length) L.push("운영자 발언이 없습니다. 이름이 대화 파일과 같은지 확인하세요.");
  else sum.quoted.forEach((m) => L.push(`> ${m.date} ${m.time} ${m.name}: ${oneLine(m.text, 300)}`, ""));
  L.push("## 할 일 표", "");
  if (!operators.length) L.push("운영자를 지정하지 않았습니다.");
  else {
    L.push("| 날짜 | 발언자 | 할 일 후보 | 상태 |", "|---|---|---|---|");
    sum.todos.forEach((m) => L.push(`| ${m.date} | ${m.name} | ${oneLine(m.text).replace(/\|/g, "/")} | 미확인 |`));
    if (!sum.todos.length) L.push("| - | - | 해당 발언 없음 | - |");
  }
  L.push("", "※ 할 일 표는 키워드(해주세요, 까지, 제출, 마감 등)로 고른 후보입니다. 끝까지 읽고 사람이 확인해야 합니다.");
  return L.join("\n") + "\n";
}

function main(argv) {
  const a = { _: [], operator: [], lines: 0, out: "", anon: false, quotes: 10, title: "" };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === "--anon") a.anon = true;
    else if (k === "--operator") a.operator.push(...argv[++i].split(",").map((s) => s.trim()).filter(Boolean));
    else if (k === "--lines") a.lines = Number(argv[++i]);
    else if (k === "--out") a.out = argv[++i];
    else if (k === "--quotes") a.quotes = Number(argv[++i]);
    else if (k === "--title") a.title = argv[++i];
    else if (k === "--help" || k === "-h") { console.log("사용법: node digest.mjs 대화.txt [--anon] [--operator 이름,이름] [--out 결과폴더] [--lines 200] [--quotes 10] [--title 제목]"); return; }
    else a._.push(k);
  }
  if (!a._[0]) { console.error("대화 txt 경로가 필요합니다. --help 참고"); process.exit(2); }
  let msgs = parse(readFileSync(a._[0], "utf8"));
  if (!msgs.length) { console.error("읽은 발언이 0건입니다. 카카오톡 내보내기 txt가 맞는지 확인하세요."); process.exit(1); }
  let operators = a.operator;
  if (a.anon) {
    const r = anonymize(msgs);
    msgs = r.msgs;
    operators = operators.map((o) => r.map.get(o)).filter(Boolean);
    if (a.operator.length && !operators.length) console.error("경고: 운영자 이름이 대화에 없습니다.");
  }
  const sum = summarize(msgs, { operators, quotes: a.quotes });
  const md = render(msgs, sum, { title: a.title, operators });
  if (!a.out) { process.stdout.write(md); return; }
  mkdirSync(a.out, { recursive: true });
  writeFileSync(join(a.out, "정리.md"), md);
  const flat = msgs.map((m) => `${m.date} ${m.time} ${m.name}: ${m.text.replace(/\n/g, " / ")}`);
  writeFileSync(join(a.out, "발언목록.txt"), flat.join("\n") + "\n");
  let chunks = 0;
  if (a.lines > 0) {
    for (let i = 0; i < flat.length; i += a.lines) {
      chunks++;
      writeFileSync(join(a.out, `읽기_${String(chunks).padStart(2, "0")}.txt`), flat.slice(i, i + a.lines).join("\n") + "\n");
    }
  }
  console.log(`저장: ${a.out} (발언 ${msgs.length}건${chunks ? `, 읽기용 ${chunks}조각` : ""})`);
}

if (process.argv[1] && basename(process.argv[1]) === "digest.mjs") main(process.argv.slice(2));
