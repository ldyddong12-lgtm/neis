/* ==========================================================
   관찰노트 — script.js
   localStorage 기반 학생 / 관찰기록 / 초안 관리
   ※ 모든 예시 데이터는 가상의 데이터로만 사용하세요
   // 생기부 초안 작성 도구 - 글자수/중복표현 검사 기능 점검 완료.
   ========================================================== */

const KEY_STUDENTS = "obsnote_students";
const KEY_RECORDS = "obsnote_records";
const KEY_DRAFT_PREFIX = "obsnote_draft_";

const DB = {
  getStudents(){ return JSON.parse(localStorage.getItem(KEY_STUDENTS) || "[]"); },
  saveStudents(list){ localStorage.setItem(KEY_STUDENTS, JSON.stringify(list)); },
  getRecords(){ return JSON.parse(localStorage.getItem(KEY_RECORDS) || "[]"); },
  saveRecords(list){ localStorage.setItem(KEY_RECORDS, JSON.stringify(list)); },
  getDraft(studentId){ return localStorage.getItem(KEY_DRAFT_PREFIX + studentId) || ""; },
  saveDraft(studentId, text){ localStorage.setItem(KEY_DRAFT_PREFIX + studentId, text); },
};

function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }

function showToast(msg){
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(()=> toast.classList.remove("show"), 2200);
}

function escapeHtml(str){
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

/* ---------- 네비게이션 ---------- */
function initNav(){
  const buttons = document.querySelectorAll(".nav-btn");
  buttons.forEach((btn)=>{
    btn.addEventListener("click", ()=>{
      buttons.forEach((b)=> b.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll(".view").forEach((v)=> v.classList.remove("active"));
      document.getElementById("view-" + btn.dataset.view).classList.add("active");

      if(btn.dataset.view === "entry") populateStudentSelect(document.getElementById("entryStudent"));
      if(btn.dataset.view === "records"){
        populateStudentSelect(document.getElementById("filterStudent"), true);
        renderRecords();
      }
      if(btn.dataset.view === "draft") populateStudentSelect(document.getElementById("draftStudent"));
      if(btn.dataset.view === "students") renderStudents();
      updateFooter();
    });
  });
}

function updateFooter(){
  document.getElementById("studentCountFooter").textContent =
    `학생 ${DB.getStudents().length}명 · 기록 ${DB.getRecords().length}건`;
}

/* ==========================================================
   01 학생 관리
   ========================================================== */
function renderStudents(){
  const students = DB.getStudents();
  const search = (document.getElementById("studentSearch").value || "").trim().toLowerCase();
  const filtered = students.filter((s)=> s.name.toLowerCase().includes(search) || s.studentNo.toLowerCase().includes(search));

  const tbody = document.getElementById("studentTableBody");
  const empty = document.getElementById("studentEmptyState");
  tbody.innerHTML = "";

  if(filtered.length === 0){
    empty.style.display = "block";
  } else {
    empty.style.display = "none";
    filtered.forEach((s, idx)=>{
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${idx+1}</td>
        <td><strong>${escapeHtml(s.name)}</strong></td>
        <td>${escapeHtml(s.studentNo)}</td>
        <td>${escapeHtml(s.studentClass)}</td>
        <td class="row-actions">
          <button class="btn-small" data-action="edit-student" data-id="${s.id}">수정</button>
          <button class="btn-small danger" data-action="delete-student" data-id="${s.id}">삭제</button>
        </td>`;
      tbody.appendChild(tr);
    });
  }
  updateFooter();
}

function openStudentModal(student = null){
  document.getElementById("studentForm").reset();
  document.getElementById("studentModalTitle").textContent = student ? "학생 정보 수정" : "학생 등록";
  document.getElementById("studentId").value = student ? student.id : "";
  if(student){
    document.getElementById("studentName").value = student.name;
    document.getElementById("studentNo").value = student.studentNo;
    document.getElementById("studentClass").value = student.studentClass;
  }
  document.getElementById("studentModalBackdrop").classList.add("active");
}
function closeStudentModal(){ document.getElementById("studentModalBackdrop").classList.remove("active"); }

function initStudentForm(){
  document.getElementById("btnAddStudent").addEventListener("click", ()=> openStudentModal());
  document.getElementById("studentModalClose").addEventListener("click", closeStudentModal);
  document.getElementById("studentModalCancel").addEventListener("click", closeStudentModal);

  document.getElementById("studentForm").addEventListener("submit", (e)=>{
    e.preventDefault();
    const id = document.getElementById("studentId").value;
    const name = document.getElementById("studentName").value.trim();
    const studentNo = document.getElementById("studentNo").value.trim();
    const studentClass = document.getElementById("studentClass").value.trim();
    if(!name || !studentNo || !studentClass) return;

    const students = DB.getStudents();
    if(id){
      const idx = students.findIndex((s)=> s.id === id);
      if(idx > -1) students[idx] = { ...students[idx], name, studentNo, studentClass };
      showToast("학생 정보를 수정했습니다.");
    } else {
      if(students.some((s)=> s.studentNo === studentNo)){ alert("이미 등록된 학번입니다."); return; }
      students.push({ id: uid(), name, studentNo, studentClass });
      showToast("학생을 등록했습니다.");
    }
    DB.saveStudents(students);
    closeStudentModal();
    renderStudents();
  });

  document.getElementById("studentSearch").addEventListener("input", renderStudents);

  document.getElementById("studentTableBody").addEventListener("click", (e)=>{
    const btn = e.target.closest("button");
    if(!btn) return;
    const id = btn.dataset.id;
    if(btn.dataset.action === "edit-student"){
      const student = DB.getStudents().find((s)=> s.id === id);
      if(student) openStudentModal(student);
    }
    if(btn.dataset.action === "delete-student"){
      const student = DB.getStudents().find((s)=> s.id === id);
      const relatedCount = DB.getRecords().filter((r)=> r.studentId === id).length;
      const msg = relatedCount > 0
        ? `'${student.name}' 학생을 삭제하면 연결된 관찰 기록 ${relatedCount}건도 함께 삭제됩니다. 계속하시겠습니까?`
        : `'${student.name}' 학생을 삭제하시겠습니까?`;
      openConfirmModal(msg, ()=>{
        DB.saveStudents(DB.getStudents().filter((s)=> s.id !== id));
        DB.saveRecords(DB.getRecords().filter((r)=> r.studentId !== id));
        renderStudents();
        showToast("학생을 삭제했습니다.");
      });
    }
  });
}

/* ---------- 공용: 학생 선택 옵션 ---------- */
function populateStudentSelect(selectEl, includeAllOption = false){
  const students = DB.getStudents();
  const current = selectEl.value;
  selectEl.innerHTML = "";
  if(includeAllOption){
    const opt = document.createElement("option");
    opt.value = "all"; opt.textContent = "전체 학생";
    selectEl.appendChild(opt);
  } else {
    const ph = document.createElement("option");
    ph.value = ""; ph.textContent = "학생을 선택하세요";
    selectEl.appendChild(ph);
  }
  students.forEach((s)=>{
    const opt = document.createElement("option");
    opt.value = s.id;
    opt.textContent = `${s.name} (${s.studentClass})`;
    selectEl.appendChild(opt);
  });
  if([...selectEl.options].some((o)=> o.value === current)) selectEl.value = current;
}

/* ==========================================================
   02 관찰 기록 입력
   ========================================================== */
function parseTags(str){
  return (str || "").split(",").map((t)=> t.trim()).filter(Boolean);
}

function initEntryForm(){
  document.getElementById("entryForm").addEventListener("submit", (e)=>{
    e.preventDefault();
    const studentId = document.getElementById("entryStudent").value;
    const date = document.getElementById("entryDate").value;
    const tags = parseTags(document.getElementById("entryTags").value);
    const content = document.getElementById("entryContent").value.trim();

    if(!studentId){ alert("학생을 선택하세요."); return; }
    if(!content){ alert("관찰 내용을 입력하세요."); return; }

    const records = DB.getRecords();
    records.push({ id: uid(), studentId, date, tags, content });
    DB.saveRecords(records);

    document.getElementById("entryForm").reset();
    const today = new Date().toISOString().slice(0,10);
    document.getElementById("entryDate").value = today;
    showToast("관찰 기록을 저장했습니다.");
    updateFooter();
  });
}

/* ==========================================================
   03 기록 조회 · 검색
   ========================================================== */
function renderRecords(){
  const students = DB.getStudents();
  const studentMap = Object.fromEntries(students.map((s)=> [s.id, s]));
  let records = DB.getRecords();

  const fStudent = document.getElementById("filterStudent").value;
  const keyword = (document.getElementById("filterKeyword").value || "").trim().toLowerCase();

  if(fStudent !== "all") records = records.filter((r)=> r.studentId === fStudent);
  if(keyword){
    records = records.filter((r)=>
      r.content.toLowerCase().includes(keyword) ||
      (r.tags || []).some((t)=> t.toLowerCase().includes(keyword))
    );
  }
  records = records.slice().sort((a,b)=> (b.date || "").localeCompare(a.date || ""));

  const tbody = document.getElementById("recordTableBody");
  const empty = document.getElementById("recordEmptyState");
  tbody.innerHTML = "";

  if(records.length === 0){
    empty.style.display = "block";
  } else {
    empty.style.display = "none";
    records.forEach((r)=>{
      const student = studentMap[r.studentId];
      const tagsHtml = (r.tags || []).map((t)=> `<span class="tag-chip">${escapeHtml(t)}</span>`).join("");
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${escapeHtml(r.date || "-")}</td>
        <td>${student ? escapeHtml(student.name) : "<em>삭제된 학생</em>"}</td>
        <td>${tagsHtml || "-"}</td>
        <td>${escapeHtml(r.content)}</td>
        <td class="row-actions">
          <button class="btn-small" data-action="edit-record" data-id="${r.id}">수정</button>
          <button class="btn-small danger" data-action="delete-record" data-id="${r.id}">삭제</button>
        </td>`;
      tbody.appendChild(tr);
    });
  }
}

function openRecordEditModal(record){
  populateStudentSelect(document.getElementById("editStudent"));
  document.getElementById("editRecordId").value = record.id;
  document.getElementById("editStudent").value = record.studentId;
  document.getElementById("editDate").value = record.date;
  document.getElementById("editTags").value = (record.tags || []).join(", ");
  document.getElementById("editContent").value = record.content;
  document.getElementById("recordModalBackdrop").classList.add("active");
}
function closeRecordEditModal(){ document.getElementById("recordModalBackdrop").classList.remove("active"); }

function initRecordsView(){
  document.getElementById("filterStudent").addEventListener("change", renderRecords);
  document.getElementById("filterKeyword").addEventListener("input", renderRecords);

  document.getElementById("recordTableBody").addEventListener("click", (e)=>{
    const btn = e.target.closest("button");
    if(!btn) return;
    const id = btn.dataset.id;
    if(btn.dataset.action === "edit-record"){
      const record = DB.getRecords().find((r)=> r.id === id);
      if(record) openRecordEditModal(record);
    }
    if(btn.dataset.action === "delete-record"){
      openConfirmModal("이 관찰 기록을 삭제하시겠습니까?", ()=>{
        DB.saveRecords(DB.getRecords().filter((r)=> r.id !== id));
        renderRecords();
        updateFooter();
        showToast("기록을 삭제했습니다.");
      });
    }
  });

  document.getElementById("recordModalClose").addEventListener("click", closeRecordEditModal);
  document.getElementById("recordModalCancel").addEventListener("click", closeRecordEditModal);

  document.getElementById("recordEditForm").addEventListener("submit", (e)=>{
    e.preventDefault();
    const id = document.getElementById("editRecordId").value;
    const studentId = document.getElementById("editStudent").value;
    const date = document.getElementById("editDate").value;
    const tags = parseTags(document.getElementById("editTags").value);
    const content = document.getElementById("editContent").value.trim();
    if(!studentId || !content){ alert("학생과 내용을 확인하세요."); return; }

    const records = DB.getRecords();
    const idx = records.findIndex((r)=> r.id === id);
    if(idx > -1) records[idx] = { ...records[idx], studentId, date, tags, content };
    DB.saveRecords(records);
    closeRecordEditModal();
    renderRecords();
    showToast("기록을 수정했습니다.");
  });
}

/* ==========================================================
   04 생기부 초안 작성
   ========================================================== */
const STOPWORDS = new Set([
  "그리고","그래서","하지만","또한","그러나","때문에","통해","대해","있음","있다",
  "하는","하며","하고","것을","것으로","것이","등을","등의","자신의","매우","항상",
  "학생은","학생이","수업","활동","모습을","모습이","보임","보였음","이를","위해"
]);

function tokenize(text){
  return (text.match(/[가-힣A-Za-z0-9]+/g) || []).filter((w)=> w.length >= 2 && !STOPWORDS.has(w));
}

function findDuplicates(text){
  const words = tokenize(text);
  const freq = {};
  words.forEach((w)=> { freq[w] = (freq[w] || 0) + 1; });
  return Object.entries(freq).filter(([, count])=> count >= 3).sort((a,b)=> b[1]-a[1]);
}

function renderDraftRef(studentId){
  const list = document.getElementById("draftRefList");
  if(!studentId){
    list.innerHTML = `<p class="empty-state small" style="display:block;">학생을 선택하면 쌓인 관찰 기록이 여기 표시됩니다.</p>`;
    return;
  }
  const records = DB.getRecords()
    .filter((r)=> r.studentId === studentId)
    .sort((a,b)=> (a.date || "").localeCompare(b.date || ""));

  if(records.length === 0){
    list.innerHTML = `<p class="empty-state small" style="display:block;">이 학생의 관찰 기록이 아직 없습니다. &lsquo;관찰 기록 입력&rsquo;에서 먼저 기록해보세요.</p>`;
    return;
  }
  list.innerHTML = records.map((r)=> `
    <div class="ref-item">
      <div class="ref-date">${escapeHtml(r.date || "-")} ${(r.tags||[]).map((t)=>`#${escapeHtml(t)}`).join(" ")}</div>
      <div>${escapeHtml(r.content)}</div>
    </div>
  `).join("");
}

function updateCharCount(){
  const text = document.getElementById("draftText").value;
  const limit = parseInt(document.getElementById("charLimit").value, 10) || 1500;
  const count = text.length;
  document.getElementById("charCount").textContent = count;
  const warning = document.getElementById("charWarning");
  warning.textContent = count > limit ? `제한 글자 수를 ${count - limit}자 초과했습니다.` : "";
}

function initDraftView(){
  const studentSelect = document.getElementById("draftStudent");

  studentSelect.addEventListener("change", ()=>{
    const id = studentSelect.value;
    renderDraftRef(id);
    document.getElementById("draftText").value = id ? DB.getDraft(id) : "";
    document.getElementById("dupResult").innerHTML = "";
    updateCharCount();
  });

  document.getElementById("draftText").addEventListener("input", updateCharCount);
  document.getElementById("charLimit").addEventListener("input", updateCharCount);

  document.getElementById("btnCheckDup").addEventListener("click", ()=>{
    const text = document.getElementById("draftText").value;
    const dups = findDuplicates(text);
    const resultEl = document.getElementById("dupResult");
    if(dups.length === 0){
      resultEl.textContent = "3회 이상 반복된 표현이 없습니다.";
    } else {
      resultEl.innerHTML = "반복 표현 발견: " + dups.map(([w,c])=> `<span class="dup-word">${escapeHtml(w)} ×${c}</span>`).join(" ");
    }
  });

  document.getElementById("btnSaveDraft").addEventListener("click", ()=>{
    const id = studentSelect.value;
    if(!id){ alert("학생을 먼저 선택하세요."); return; }
    DB.saveDraft(id, document.getElementById("draftText").value);
    showToast("초안을 저장했습니다.");
  });

  document.getElementById("btnCopyDraft").addEventListener("click", async ()=>{
    const text = document.getElementById("draftText").value;
    if(!text){ alert("복사할 내용이 없습니다."); return; }
    try{
      await navigator.clipboard.writeText(text);
      showToast("클립보드에 복사했습니다.");
    } catch(err){
      alert("복사에 실패했습니다. 직접 선택해서 복사해주세요.");
    }
  });

  document.getElementById("btnExportDraft").addEventListener("click", ()=>{
    const id = studentSelect.value;
    const text = document.getElementById("draftText").value;
    if(!text){ alert("내보낼 내용이 없습니다."); return; }
    const student = DB.getStudents().find((s)=> s.id === id);
    const filename = student ? `${student.name}_생기부초안.txt` : "생기부초안.txt";
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("파일로 내보냈습니다.");
  });
}

/* ==========================================================
   삭제 확인 모달 (공용)
   ========================================================== */
let confirmCallback = null;
function openConfirmModal(message, onConfirm){
  document.getElementById("confirmText").textContent = message;
  confirmCallback = onConfirm;
  document.getElementById("confirmModalBackdrop").classList.add("active");
}
function closeConfirmModal(){
  document.getElementById("confirmModalBackdrop").classList.remove("active");
  confirmCallback = null;
}
function initConfirmModal(){
  document.getElementById("confirmDeleteBtn").addEventListener("click", ()=>{
    if(confirmCallback) confirmCallback();
    closeConfirmModal();
  });
  document.getElementById("confirmCancelBtn").addEventListener("click", closeConfirmModal);
}

/* ==========================================================
   초기화
   ========================================================== */
function init(){
  initNav();
  initStudentForm();
  initEntryForm();
  initRecordsView();
  initDraftView();
  initConfirmModal();

  const today = new Date().toISOString().slice(0,10);
  document.getElementById("entryDate").value = today;

  populateStudentSelect(document.getElementById("entryStudent"));
  renderStudents();
  updateFooter();
}

document.addEventListener("DOMContentLoaded", init);
