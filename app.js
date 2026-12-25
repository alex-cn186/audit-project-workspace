"use strict";

const stages = ["审计现场审查", "审计底稿", "报告撰写", "形成报告并上报"];
const dayMs = 86_400_000;
const legacyStorageKey = "audit-workspace.projects.v1";
const storageKey = "audit-workspace.state.v2";
const unassigned = "unassigned";
const backupFormat = "audit-workspace-backup";
const backupVersion = 1;
const maxBackupBytes = 8 * 1024 * 1024;
const icons = {
  shield: '<path d="M12 22s7-3 7-9V5l-7-3-7 3v8c0 6 7 9 7 9Z"/><path d="m9 12 2 2 4-4"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  "chevron-down": '<path d="m6 9 6 6 6-6"/>',
  "chevron-right": '<path d="m9 6 6 6-6 6"/>',
  layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-12 0v11"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  activity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  "circle-check": '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  chart: '<path d="M4 4v16h16M8 15h4m-2-5h7m-3-5h6"/>',
  list: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 8h.01M11 8h5M8 12h.01M11 12h5M8 16h.01M11 16h5"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="8" cy="7" r="2" fill="white"/><circle cx="15" cy="17" r="2" fill="white"/>',
  save: '<path d="M5 3h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 3v6h8V3M7 21v-8h10v8"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>'
};
const $ = (id) => document.getElementById(id);
const dialog = $("project-dialog");
const deleteDialog = $("delete-dialog");
const form = $("project-form");
const groupDialog = $("group-dialog");
const groupDeleteDialog = $("delete-group-dialog");
const backupDialog = $("backup-dialog");
const dateInputs = [];
let today = localDay();
let editingId = null;
let editingGroupId = null;
let deletingGroupId = null;
let toastTimer;
let pendingBackup = null;

function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label !== undefined) node.textContent = label;
  return node;
}

function iconMarkup(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + icons[name] + '</svg>';
}

function dayNumber(value) {
  return Date.parse(value + "T00:00:00Z") / dayMs;
}

function dayString(day) {
  return new Date(day * dayMs).toISOString().slice(0, 10);
}

function localDay() {
  const date = new Date();
  const localDate = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  return dayNumber(localDate);
}

function seedState() {
  return {
    groups: [{"id": "audit-team-1", "name": "审计一组"}, {"id": "audit-team-2", "name": "审计二组"}, {"id": "audit-team-3", "name": "审计三组"}],
    projects: [
      {"id": "audit-2026-12-1-01", "name": "中化兴海经责审计", "dates": ["", "", "", ""], "groupId": "audit-team-1", "submitted": false, "example": false},
      {"id": "audit-2026-12-1-02", "name": "石油销售公司内控监督评价", "dates": ["", "", "", ""], "groupId": "audit-team-1", "submitted": false, "example": false},
      {"id": "audit-2026-12-1-03", "name": "能源物流公司内控监督评价", "dates": ["", "", "", ""], "groupId": "audit-team-1", "submitted": false, "example": false},
      {"id": "audit-2026-12-1-04", "name": "能源工会经费审计", "dates": ["", "", "2026-12-04", ""], "groupId": "audit-team-1", "submitted": false, "example": false, "periodEnds": ["", "", "2026-12-10", ""]},
      {"id": "audit-2026-12-1-05", "name": "能源科技经责审计", "dates": ["", "", "2026-12-04", ""], "groupId": "audit-team-1", "submitted": false, "example": false, "periodEnds": ["", "", "2026-12-24", ""]},
      {"id": "audit-2026-12-1-06", "name": "66云链后评价", "dates": ["", "", "2026-12-04", ""], "groupId": "audit-team-1", "submitted": false, "example": false, "periodEnds": ["", "", "2026-12-17", ""]},
      {"id": "audit-2026-12-1-07", "name": "衍生品专项审计", "dates": ["2026-12-18", "2026-12-31", "", ""], "groupId": "audit-team-1", "submitted": false, "example": false, "periodEnds": ["2026-12-30", "2026-12-31", "", ""]},
      {"id": "audit-2026-12-2-01", "name": "川渝石油经责审计", "dates": ["", "", "", ""], "groupId": "audit-team-2", "submitted": false, "example": false},
      {"id": "audit-2026-12-2-02", "name": "自贡油库后评价", "dates": ["", "", "", ""], "groupId": "audit-team-2", "submitted": false, "example": false},
      {"id": "audit-2026-12-2-03", "name": "石油公司经责审计", "dates": ["", "", "2026-12-04", ""], "groupId": "audit-team-2", "submitted": false, "example": false, "periodEnds": ["", "", "2026-12-31", ""]},
      {"id": "audit-2026-12-2-04", "name": "伦敦石油经责审计", "dates": ["", "", "2026-12-04", ""], "groupId": "audit-team-2", "submitted": false, "example": false, "periodEnds": ["", "", "2026-12-31", ""]},
      {"id": "audit-2026-12-2-05", "name": "招标采购专项检查", "dates": ["", "", "2026-12-04", ""], "groupId": "audit-team-2", "submitted": false, "example": false, "periodEnds": ["", "", "2026-12-17", ""]},
      {"id": "audit-2026-12-2-06", "name": "Tradego后评价", "dates": ["", "", "2026-12-04", ""], "groupId": "audit-team-2", "submitted": false, "example": false, "periodEnds": ["", "", "2026-12-10", ""]},
      {"id": "audit-2026-12-2-07", "name": "东北石油经责审计", "dates": ["", "2026-12-04", "2026-12-18", ""], "groupId": "audit-team-2", "submitted": false, "example": false, "periodEnds": ["", "2026-12-17", "2026-12-31", ""]},
      {"id": "audit-2026-12-2-08", "name": "江西石油经责审计", "dates": ["2026-12-18", "2026-12-31", "", ""], "groupId": "audit-team-2", "submitted": false, "example": false, "periodEnds": ["2026-12-30", "2026-12-31", "", ""]},
      {"id": "audit-2026-12-2-09", "name": "科技研发专项审计", "dates": ["2026-12-04", "2026-12-25", "", ""], "groupId": "audit-team-2", "submitted": false, "example": false, "periodEnds": ["2026-12-24", "2026-12-31", "", ""]},
      {"id": "audit-2026-12-3-01", "name": "成品油销售经责审计", "dates": ["", "", "", ""], "groupId": "audit-team-3", "submitted": false, "example": false},
      {"id": "audit-2026-12-3-02", "name": "参与集团M项目专项审计", "dates": ["", "", "", ""], "groupId": "audit-team-3", "submitted": false, "example": false},
      {"id": "audit-2026-12-3-03", "name": "泉化储罐扩建后评价", "dates": ["", "", "", ""], "groupId": "audit-team-3", "submitted": false, "example": false},
      {"id": "audit-2026-12-3-04", "name": "新建炭黑跟踪审计", "dates": ["", "", "", ""], "groupId": "audit-team-3", "submitted": false, "example": false},
      {"id": "audit-2026-12-3-05", "name": "扬州储运经责审计", "dates": ["", "", "2026-12-04", ""], "groupId": "audit-team-3", "submitted": false, "example": false, "periodEnds": ["", "", "2026-12-17", ""]},
      {"id": "audit-2026-12-3-06", "name": "勘探公司经责审计", "dates": ["", "2026-12-04", "2026-12-18", ""], "groupId": "audit-team-3", "submitted": false, "example": false, "periodEnds": ["", "2026-12-17", "2026-12-31", ""]},
      {"id": "audit-2026-12-3-07", "name": "吉利石油经责审计", "dates": ["2026-12-18", "2026-12-31", "", ""], "groupId": "audit-team-3", "submitted": false, "example": false, "periodEnds": ["2026-12-30", "2026-12-31", "", ""]},
      {"id": "audit-2026-12-3-08", "name": "乙烯办公楼跟踪审计", "dates": ["2026-12-04", "2026-12-25", "", ""], "groupId": "audit-team-3", "submitted": false, "example": false, "periodEnds": ["2026-12-24", "2026-12-31", "", ""]}
    ]
  };
}

function readState() {
  const saved = localStorage.getItem(storageKey);
  if (saved === null) {
    const legacy = localStorage.getItem(legacyStorageKey);
    return legacy === null ? seedState() : { groups: [], projects: validatedProjects(JSON.parse(legacy)) };
  }
  const parsed = JSON.parse(saved);
  if (!Array.isArray(parsed.groups)) throw new Error("Invalid group storage");
  const groups = parsed.groups.filter((group) =>
    group && typeof group.id === "string" && typeof group.name === "string"
  );
  return { groups, projects: validatedProjects(parsed.projects) };
}

function validatedProjects(projects) {
  if (!Array.isArray(projects)) throw new Error("Invalid project storage");
  return projects.filter((project) =>
    project && typeof project.id === "string" && typeof project.name === "string" &&
    Array.isArray(project.dates) && project.dates.length === stages.length && validDates(project.dates)
  );
}

function invalidDateIndex(dates) {
  let previous = "";
  return dates.findIndex((date) => {
    if (date === "") return false;
    const day = dayNumber(date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < "0001-01-01" || date < previous ||
        !Number.isFinite(day) || dayString(day) !== date) return true;
    previous = date;
    return false;
  });
}

function validDates(dates) {
  return invalidDateIndex(dates) === -1;
}

function validPeriodEnds(ends, dates) {
  return Array.isArray(ends) && ends.length === stages.length && ends.every((end, index) => {
    if (end === "") return true;
    if (typeof end !== "string" || !dates[index] || end < dates[index] || !validDates([end])) return false;
    const next = dates.slice(index + 1).find(Boolean);
    return !next || end < next;
  });
}

function loadState() {
  try {
    return readState();
  } catch {
    return seedState();
  }
}

let state = loadState();

function writeState(update) {
  try {
    const next = update(readState());
    localStorage.setItem(storageKey, JSON.stringify(next));
    state = next;
    return null;
  } catch (error) {
    if (error instanceof WorkspaceConflict) return error.message;
    return "无法写入浏览器存储，请检查浏览器设置后重试。";
  }
}

class WorkspaceConflict extends Error {}

function exportBackup() {
  try {
    const previous = readState();
    const documentBackup = {
      format: backupFormat,
      version: backupVersion,
      exportedAt: new Date().toISOString(),
      ...previous
    };
    const blob = new Blob([JSON.stringify(documentBackup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = element("a");
    link.href = url;
    link.download = "audit-workspace-backup-" + dayString(localDay()) + ".json";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("备份文件已生成。");
  } catch {
    notify("无法读取当前浏览器的数据，未导出备份。");
  }
}

function backupNameRecord(record, maxLength) {
  return record && typeof record.id === "string" && record.id.length > 0 &&
    typeof record.name === "string" && record.name.trim().length > 0 && record.name.length <= maxLength;
}

function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new WorkspaceConflict("无法读取该 JSON 文件，请选择平台导出的备份。");
  }
  if (data?.format !== backupFormat || data.version !== backupVersion) {
    throw new WorkspaceConflict("备份格式或版本不受支持。请选择从本平台导出的 JSON 文件。");
  }
  if (!Array.isArray(data.groups) || !Array.isArray(data.projects)) {
    throw new WorkspaceConflict("备份缺少项目或小组数据。");
  }

  const groupIds = new Set();
  const groupNames = new Set();
  const groups = data.groups.map((item) => {
    if (!backupNameRecord(item, 40) || ["all", unassigned].includes(item.id) ||
        groupIds.has(item.id) || groupNames.has(item.name.trim().toLowerCase())) {
      throw new WorkspaceConflict("备份中存在无效或重复的小组。");
    }
    groupIds.add(item.id);
    groupNames.add(item.name.trim().toLowerCase());
    return { id: item.id, name: item.name.trim() };
  });
  const projectIds = new Set();
  const projects = data.projects.map((item) => {
    if (!backupNameRecord(item, 80) || projectIds.has(item.id) ||
        !Array.isArray(item.dates) || item.dates.length !== stages.length ||
        !item.dates.every((date) => typeof date === "string") || !validDates(item.dates) ||
        typeof (item.submitted ?? false) !== "boolean" || typeof (item.example ?? false) !== "boolean") {
      throw new WorkspaceConflict("备份中存在无效或重复的项目，请检查项目名称和节点日期。");
    }
    if (item.periodEnds !== undefined && !validPeriodEnds(item.periodEnds, item.dates)) {
      throw new WorkspaceConflict("备份中存在无效的排期结束日期。");
    }
    projectIds.add(item.id);
    return {
      id: item.id, name: item.name.trim(), dates: item.dates,
      ...(item.periodEnds ? { periodEnds: item.periodEnds } : {}),
      groupId: groupIds.has(item.groupId) ? item.groupId : null,
      submitted: item.submitted ?? false, example: item.example ?? false
    };
  });
  return { groups, projects };
}

function mergeBackup(current, incoming) {
  const groups = [...current.groups];
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const groupByName = new Map(groups.map((group) => [group.name.trim().toLowerCase(), group]));
  const incomingGroupMap = new Map();
  for (const group of incoming.groups) {
    const name = group.name.trim().toLowerCase();
    const existing = groupById.get(group.id) ?? groupByName.get(name);
    if (!existing) {
      groups.push(group);
      groupById.set(group.id, group);
      groupByName.set(name, group);
    }
    incomingGroupMap.set(group.id, existing?.id ?? group.id);
  }
  const currentProjectIds = new Set(current.projects.map((project) => project.id));
  const additions = incoming.projects.filter((project) => !currentProjectIds.has(project.id));
  const projects = [...current.projects, ...additions.map((project) => ({
    ...project, groupId: incomingGroupMap.get(project.groupId) ?? null
  }))];
  return { groups, projects };
}

function showBackupError(message) {
  $("backup-error").textContent = message;
  $("backup-error").hidden = false;
}

function refreshBackupDialog() {
  const replacing = $("backup-mode").value === "replace";
  $("backup-mode-hint").textContent = replacing
    ? "替换会用备份中的记录取代当前数据，建议先导出当前备份。"
    : "合并保留现有项目，跳过同编号项目，并归入已有的同名小组。";
  $("backup-confirm-label").hidden = !replacing;
  $("backup-confirm").required = replacing;
  $("apply-backup").disabled = pendingBackup === null || (replacing && !$("backup-confirm").checked);
}

function openBackupImport() {
  $("backup-form").reset();
  pendingBackup = null;
  $("backup-summary").hidden = true;
  $("backup-error").hidden = true;
  refreshBackupDialog();
  backupDialog.showModal();
  $("backup-file").focus();
}

async function readBackupFile() {
  const input = $("backup-file");
  const file = input.files[0];
  pendingBackup = null;
  $("backup-summary").hidden = true;
  $("backup-error").hidden = true;
  $("backup-confirm").checked = false;
  refreshBackupDialog();
  if (!file) return;
  if (file.size > maxBackupBytes) {
    showBackupError("备份文件超过 8 MB，无法导入。");
    return;
  }

  try {
    const contents = await file.text();
    if (!backupDialog.open || input.files[0] !== file) return;
    pendingBackup = parseBackup(contents);
    $("backup-summary").textContent = "备份包含 " + pendingBackup.groups.length + " 个小组和 " +
      pendingBackup.projects.length + " 个项目。";
    $("backup-summary").hidden = false;
  } catch (error) {
    if (!backupDialog.open || input.files[0] !== file) return;
    showBackupError(error instanceof WorkspaceConflict ? error.message : "读取备份时出错，请重新选择文件。");
  }
  refreshBackupDialog();
}

function groupOf(project, groups = state.groups) {
  return groups.some((group) => group.id === project.groupId) ? project.groupId : unassigned;
}

function selectGroupOptions(select, selected, includeAll = false) {
  select.replaceChildren();
  if (includeAll) select.add(new Option("全部小组", "all"));
  state.groups.forEach((group) => select.add(new Option(group.name, group.id)));
  select.add(new Option("未分组", unassigned));
  select.value = Array.from(select.options).some((option) => option.value === selected)
    ? selected : includeAll ? "all" : unassigned;
}

function visibleProjects() {
  const selected = $("group-filter").value;
  return selected === "all" ? state.projects : state.projects.filter((project) => groupOf(project) === selected);
}

function groupedProjects(projects) {
  const groups = [...state.groups, { id: unassigned, name: "未分组" }];
  const buckets = new Map(groups.map((group) => [group.id, { ...group, projects: [] }]));
  projects.forEach((project) => buckets.get(groupOf(project)).projects.push(project));
  return Array.from(buckets.values()).filter((group) => group.projects.length > 0);
}

function statusOf(project) {
  const todayString = dayString(today);
  if (project.dates.every((date) => date === "")) {
    return { index: -1, kind: "pending", label: "未排期", className: "pending" };
  }
  const index = project.dates.findLastIndex((date) => date !== "" && date <= todayString);
  if (index < 0) return { index, kind: "pending", label: "待开始", className: "pending" };
  if (index === 3 && project.submitted) return { index, kind: "done", label: "已完成上报", className: "stage-3" };
  return { index, kind: "active", label: stages[index], className: "stage-" + index };
}

function badge(status) {
  return element("span", "badge " + status.className, status.label);
}

function projectLink(project) {
  const button = element("button", "project-link", project.name);
  button.type = "button";
  button.title = project.example ? project.name + "（示例项目）" : project.name;
  button.addEventListener("click", () => openEditor(project));
  return button;
}

function renderSummary() {
  const projects = visibleProjects();
  const statuses = projects.map(statusOf);
  $("total-count").textContent = projects.length;
  ["active", "pending", "done"].forEach((kind) => {
    $(kind + "-count").textContent = statuses.filter((status) => status.kind === kind).length;
  });
  const date = $("today-date");
  date.dateTime = dayString(today);
  date.textContent = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric", month: "long", day: "numeric", weekday: "short", timeZone: "UTC"
  }).format(today * dayMs);
}

function timelineRange(projects) {
  const range = $("range").value;
  if (range !== "all") {
    const half = Number(range) / 2;
    return { start: today - half, end: today + half };
  }
  const dates = projects.flatMap((project) => {
    const ends = validPeriodEnds(project.periodEnds, project.dates) ? project.periodEnds : [];
    return [...project.dates, ...ends].filter(Boolean).map(dayNumber);
  });
  if (!dates.length) return { start: today - 10, end: today + 10 };
  const start = dates.reduce((minimum, day) => Math.min(minimum, day), Infinity);
  const end = dates.reduce((maximum, day) => Math.max(maximum, day), -Infinity);
  const padding = Math.max(3, Math.ceil((end - start) * 0.045));
  return { start: start - padding, end: end + padding };
}

function addPositioned(parent, tag, className, position, label) {
  const node = element(tag, className, label);
  node.style.setProperty("--position", position + "%");
  parent.append(node);
  return node;
}

function addGrid(container, positions, todayPosition, axis = false) {
  positions.forEach(({ position, day }, index) => {
    if (index > 0 && index < positions.length - 1) addPositioned(container, "span", "grid-line", position);
    if (axis) {
      const edge = index === 0 ? " first" : index === positions.length - 1 ? " last" : "";
      const marker = addPositioned(container, "time", "axis-date" + edge, position, dayString(day).slice(5).replace("-", "/"));
      marker.dateTime = dayString(day);
      marker.title = dayString(day);
    }
  });
  if (todayPosition < 0 || todayPosition > 100) return;
  const line = addPositioned(container, "span", "today-line", todayPosition);
  if (axis) {
    const edge = todayPosition < 3 ? " edge-left" : todayPosition > 97 ? " edge-right" : "";
    line.append(element("span", "today-tag" + edge, "今天"));
  } else {
    line.setAttribute("aria-hidden", "true");
  }
}

function addStageBars(track, project, status, range, toPercent) {
  const dates = project.dates.map((date) => date ? dayNumber(date) : null);
  const ends = validPeriodEnds(project.periodEnds, project.dates) ? project.periodEnds : [];
  dates.forEach((day, index) => {
    if (day === null) return;
    // Keep isolated known dates as milestones when the next stage is unplanned.
    const finalStageActive = index === dates.length - 1 && status.kind === "active";
    const plannedEnd = ends[index];
    const end = plannedEnd ? dayNumber(plannedEnd) + 1
      : dates[index + 1] ?? (finalStageActive ? Math.max(today, day) : day);
    const milestone = end === day;
    if (end < range.start || day > range.end || (!milestone && (end === range.start || day === range.end))) return;
    const left = toPercent(Math.max(day, range.start));
    const width = toPercent(Math.min(end, range.end)) - left;
    const current = status.kind === "active" && status.index === index;
    const classes = ["stage-bar", "stage-" + index];
    if (current) classes.push("current");
    if (width < 6) classes.push("narrow");
    if (milestone) classes.push("milestone");
    const bar = addPositioned(track, "button", classes.join(" "), left, width >= 9 ? stages[index] : undefined);
    bar.type = "button";
    bar.style.setProperty("--width", (width >= 1 ? width - .24 : width) + "%");
    bar.title = project.name + " · " + stages[index] + " · " + project.dates[index] +
      (plannedEnd && plannedEnd !== project.dates[index] ? " 至 " + plannedEnd : "");
    bar.setAttribute("aria-label", bar.title + (current ? "（当前环节）" : ""));
    bar.addEventListener("click", () => openEditor(project));
  });
}

function renderChart() {
  const chart = $("chart");
  const projects = visibleProjects();
  chart.replaceChildren();
  chart.classList.toggle("is-empty", projects.length === 0);
  if (projects.length === 0) {
    const message = state.projects.length ? "所选小组暂无审计项目。" : "还没有审计项目。新建项目后即可查看进度。";
    chart.append(element("p", "empty", message));
    return;
  }
  const range = timelineRange(projects);
  const toPercent = (day) => (day - range.start) / (range.end - range.start) * 100;
  const positions = Array.from({ length: 7 }, (_, index) => {
    const day = Math.round(range.start + (range.end - range.start) * index / 6);
    return { position: toPercent(day), day };
  });
  const todayPosition = toPercent(today);
  const header = element("div", "chart-row chart-head");
  header.append(element("div", "chart-label", "审计项目 / 当前环节"));
  const axis = element("div", "axis");
  addGrid(axis, positions, todayPosition, true);
  header.append(axis);
  chart.append(header);
  groupedProjects(projects).forEach((group) => {
    const groupRow = element("div", "chart-row chart-group");
    const groupLabel = element("div", "chart-label", group.name);
    groupLabel.title = group.name;
    const groupTrack = element("div", "track");
    addGrid(groupTrack, positions, todayPosition);
    groupRow.append(groupLabel, groupTrack);
    chart.append(groupRow);
    group.projects.forEach((project) => {
      const status = statusOf(project);
      const row = element("div", "chart-row");
      const label = element("div", "chart-label");
      label.append(projectLink(project), badge(status));
      const track = element("div", "track");
      addGrid(track, positions, todayPosition);
      addStageBars(track, project, status, range, toPercent);
      row.append(label, track);
      chart.append(row);
    });
  });
}

function renderTable() {
  const list = $("project-rows");
  const filter = $("status-filter").value;
  const query = $("search").value.trim().toLocaleLowerCase("zh-CN");
  const matches = visibleProjects().filter((project) =>
    project.name.toLocaleLowerCase("zh-CN").includes(query) &&
    (filter === "all" || statusOf(project).kind === filter)
  );
  list.replaceChildren();
  groupedProjects(matches).forEach((group) => {
    const headingRow = element("tr");
    const heading = element("th", "project-group-title", group.name);
    heading.colSpan = 5;
    headingRow.append(heading);
    list.append(headingRow);
    group.projects.forEach((project) => {
      const row = element("tr");
      const name = element("td");
      name.append(projectLink(project));
      const status = element("td");
      status.append(badge(statusOf(project)));
      const action = element("td");
      const edit = element("button", "text-button", "编辑");
      edit.type = "button";
      edit.setAttribute("aria-label", "编辑 " + project.name);
      edit.addEventListener("click", () => openEditor(project));
      action.append(edit);
      row.append(name, status, element("td", "", project.dates[0] || "—"), element("td", "", project.dates[3] || "—"), action);
      list.append(row);
    });
  });
  if (!matches.length) {
    const row = element("tr");
    const message = state.projects.length ? "未找到符合条件的项目。" : "还没有项目，点击「新建审计项目」开始。";
    const cell = element("td", "empty", message);
    cell.colSpan = 5;
    row.append(cell);
    list.append(row);
  }
  const exampleCount = matches.filter((project) => project.example).length;
  $("table-foot").textContent = "共 " + matches.length + " 个项目" + (exampleCount ? " · 含 " + exampleCount + " 个示例项目" : "");
}

function renderGroups() {
  const list = $("group-rows");
  list.replaceChildren();
  if (state.groups.length === 0) {
    const row = element("tr");
    const message = element("td", "empty", "暂无审计小组。点击「新增小组」进行配置。");
    message.colSpan = 3;
    row.append(message);
    list.append(row);
    return;
  }
  const counts = new Map(groupedProjects(state.projects).map((group) => [group.id, group.projects.length]));
  state.groups.forEach((group) => {
    const row = element("tr");
    const actions = element("td");
    const buttons = element("div", "group-actions");
    const edit = element("button", "text-button", "编辑");
    edit.type = "button";
    edit.setAttribute("aria-label", "编辑小组 " + group.name);
    edit.addEventListener("click", () => openGroupEditor(group));
    const remove = element("button", "text-button remove-group", "删除");
    remove.type = "button";
    remove.setAttribute("aria-label", "删除小组 " + group.name);
    remove.addEventListener("click", () => askToRemoveGroup(group, counts.get(group.id) ?? 0));
    buttons.append(edit, remove);
    actions.append(buttons);
    row.append(element("td", "group-name", group.name), element("td", "", counts.get(group.id) ?? 0), actions);
    list.append(row);
  });
}

function renderDashboard() {
  renderSummary();
  renderChart();
  renderTable();
}

function render() {
  const filter = $("group-filter");
  selectGroupOptions(filter, filter.value, true);
  if (dialog.open) {
    const field = $("project-group");
    selectGroupOptions(field, field.value);
  }
  renderDashboard();
  renderGroups();
}

function editorDates() {
  return dateInputs.map((input) => input.value);
}

function updateEditor() {
  const dates = editorDates();
  const canSubmit = dates[3] !== "" && dates[3] <= dayString(today);
  const submitted = $("submitted");
  submitted.disabled = !canSubmit;
  if (!canSubmit) submitted.checked = false;
  $("submission-hint").textContent = canSubmit ? "实际完成上报后勾选。" : "到达计划上报日期后可标记完成。";
  const status = $("editor-status");
  status.replaceChildren(element("span", "", "当前环节"));
  status.append(validDates(dates)
    ? badge(statusOf({ dates, submitted: submitted.checked }))
    : element("span", "badge pending", "请依次填写节点日期"));
  $("form-error").hidden = true;
}

function openEditor(project) {
  editingId = project?.id ?? null;
  form.reset();
  $("dialog-title").textContent = project ? "编辑审计项目" : "新建审计项目";
  $("project-name").value = project?.name ?? "";
  selectGroupOptions($("project-group"), project ? groupOf(project) : $("group-filter").value);
  dateInputs.forEach((input, index) => { input.value = project?.dates[index] ?? ""; });
  $("submitted").checked = project?.submitted ?? false;
  $("delete-project").hidden = !project;
  updateEditor();
  dialog.showModal();
  $("project-name").focus();
}

function openGroupEditor(group) {
  editingGroupId = group?.id ?? null;
  $("group-dialog-title").textContent = group ? "编辑审计小组" : "新增审计小组";
  $("group-name").value = group?.name ?? "";
  $("group-error").hidden = true;
  groupDialog.showModal();
  $("group-name").focus();
}

function showGroupError(message) {
  $("group-error").textContent = message;
  $("group-error").hidden = false;
  $("group-name").focus();
}

function askToRemoveGroup(group, projectCount) {
  deletingGroupId = group.id;
  const consequence = projectCount > 0
    ? "该组的 " + projectCount + " 个项目将转为「未分组」。"
    : "删除后可重新创建同名小组。";
  $("delete-group-description").textContent = "确定删除「" + group.name + "」？" + consequence;
  $("delete-group-error").hidden = true;
  groupDeleteDialog.showModal();
  $("cancel-delete-group").focus();
}

function formError(message, input) {
  $("form-error").textContent = message;
  $("form-error").hidden = false;
  input?.focus();
}

function notify(message) {
  const toast = $("toast");
  toast.hidden = false;
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4200);
}

function refreshDate() {
  const nextDay = localDay();
  if (nextDay === today) return;
  today = nextDay;
  render();
  if (dialog.open) updateEditor();
}

document.querySelectorAll("[data-icon]").forEach((node) => { node.innerHTML = iconMarkup(node.dataset.icon); });
stages.forEach((stage, index) => {
  const legendItem = element("span", "legend-item");
  legendItem.append(element("span", "legend-dot stage-" + index), document.createTextNode(stage));
  $("legend").append(legendItem);
  const label = element("label", "field", stage);
  const input = element("input");
  input.type = "date";
  input.min = "0001-01-01";
  input.max = "9999-12-31";
  input.addEventListener("input", updateEditor);
  label.append(input);
  dateInputs.push(input);
  $("editor-dates").append(label);
});

$("new-project").addEventListener("click", () => openEditor());
["close-dialog", "cancel-dialog"].forEach((id) => $(id).addEventListener("click", () => dialog.close()));
$("submitted").addEventListener("change", updateEditor);
$("range").addEventListener("change", renderChart);
$("search").addEventListener("input", renderTable);
$("status-filter").addEventListener("change", renderTable);
$("group-filter").addEventListener("change", renderDashboard);
$("new-group").addEventListener("click", () => openGroupEditor());
["close-group", "cancel-group"].forEach((id) => $(id).addEventListener("click", () => groupDialog.close()));
$("group-name").addEventListener("input", () => { $("group-error").hidden = true; });

$("group-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("group-name").value.trim();
  if (!name) {
    showGroupError("请输入小组名称。");
    return;
  }
  const group = { id: editingGroupId ?? crypto.randomUUID(), name };
  const error = writeState((current) => {
    if (current.groups.some((item) => item.id !== group.id && item.name.toLowerCase() === name.toLowerCase())) {
      throw new WorkspaceConflict("该小组名称已存在。");
    }
    if (editingGroupId && !current.groups.some((item) => item.id === editingGroupId)) {
      throw new WorkspaceConflict("此小组已被删除，请关闭后重试。");
    }
    const groups = editingGroupId
      ? current.groups.map((item) => item.id === editingGroupId ? group : item)
      : [...current.groups, group];
    return { ...current, groups };
  });
  if (error) {
    showGroupError(error);
    return;
  }
  groupDialog.close();
  render();
  notify(editingGroupId ? "小组名称已更新。" : "审计小组已新增。");
});

$("cancel-delete-group").addEventListener("click", () => groupDeleteDialog.close());
$("confirm-delete-group").addEventListener("click", () => {
  const error = writeState((current) => ({
    groups: current.groups.filter((group) => group.id !== deletingGroupId),
    projects: current.projects.map((project) => project.groupId === deletingGroupId
      ? { ...project, groupId: null } : project)
  }));
  if (error) {
    $("delete-group-error").textContent = error;
    $("delete-group-error").hidden = false;
    return;
  }
  groupDeleteDialog.close();
  render();
  notify("小组已删除。");
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = $("project-name").value.trim();
  const dates = editorDates();
  if (!name) {
    formError("请输入项目名称。", $("project-name"));
    return;
  }
  const outOfOrder = invalidDateIndex(dates);
  if (outOfOrder !== -1) {
    formError("请填写有效日期，已填写的后一阶段日期不能早于前一阶段。", dateInputs[outOfOrder]);
    return;
  }
  const submitted = $("submitted").checked && dates[3] !== "" && dates[3] <= dayString(today);
  const selectedGroup = $("project-group").value;
  const project = { id: editingId ?? crypto.randomUUID(), name, dates, submitted, example: false, groupId: selectedGroup === unassigned ? null : selectedGroup };
  const error = writeState((current) => {
    if (project.groupId && !current.groups.some((group) => group.id === project.groupId)) {
      throw new WorkspaceConflict("所选小组已删除，请重新选择。");
    }
    if (editingId && !current.projects.some((item) => item.id === editingId)) {
      throw new WorkspaceConflict("此项目已被删除，请关闭后重试。");
    }
    const projects = editingId
      ? current.projects.map((item) => {
        if (item.id !== editingId) return item;
        if (item.periodEnds && item.dates.every((date, index) => date === project.dates[index])) {
          return { ...project, periodEnds: item.periodEnds };
        }
        return project;
      })
      : [...current.projects, project];
    return { ...current, projects };
  });
  if (error) {
    formError(error);
    return;
  }
  dialog.close();
  render();
  notify(editingId ? "项目已更新。" : "审计项目已创建。");
});

$("delete-project").addEventListener("click", () => {
  $("delete-description").textContent = "确定删除「" + $("project-name").value.trim() + "」？删除后无法恢复。";
  deleteDialog.showModal();
  $("cancel-delete").focus();
});
$("cancel-delete").addEventListener("click", () => deleteDialog.close());
$("confirm-delete").addEventListener("click", () => {
  const error = writeState((current) => ({
    ...current, projects: current.projects.filter((project) => project.id !== editingId)
  }));
  if (error) {
    deleteDialog.close();
    formError(error);
    return;
  }
  deleteDialog.close();
  dialog.close();
  render();
  notify("项目已删除。");
});
$("export-backup").addEventListener("click", exportBackup);
$("open-backup-import").addEventListener("click", openBackupImport);
["close-backup", "cancel-backup"].forEach((id) =>
  $(id).addEventListener("click", () => backupDialog.close())
);
$("backup-file").addEventListener("change", readBackupFile);
$("backup-mode").addEventListener("change", () => {
  $("backup-confirm").checked = false;
  refreshBackupDialog();
});
$("backup-confirm").addEventListener("change", refreshBackupDialog);
$("backup-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const replacing = $("backup-mode").value === "replace";
  if (!pendingBackup || (replacing && !$("backup-confirm").checked)) return;
  let added = 0;
  const error = writeState((current) => {
    if (replacing) return pendingBackup;
    const merged = mergeBackup(current, pendingBackup);
    added = merged.projects.length - current.projects.length;
    return merged;
  });
  if (error) {
    showBackupError(error);
    return;
  }
  const projectCount = pendingBackup.projects.length;
  backupDialog.close();
  pendingBackup = null;
  render();
  notify(replacing ? "备份已恢复，共 " + projectCount + " 个项目。"
    : "合并完成，新增 " + added + " 个项目，跳过 " + (projectCount - added) + " 个已有项目。");
});

document.querySelectorAll(".nav-sub a").forEach((link) => {
  link.addEventListener("click", () => {
    document.querySelectorAll(".nav-sub a").forEach((item) => item.classList.toggle("sub-active", item === link));
  });
});
window.addEventListener("storage", (event) => {
  if (event.key === storageKey || event.key === legacyStorageKey || event.key === null) {
    state = loadState();
    render();
  }
});
window.addEventListener("focus", refreshDate);
setInterval(refreshDate, 60_000);
render();
