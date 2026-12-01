# RTBS Dependency Map

> **Status:** Proposed dependency baseline. Only task IDs listed in the Master Task Board are valid task dependencies.

## 1. Hierarchy links

```text
RTBS-PRJ
├── PH-0 → M0 → E1 → US-001..US-003
├── PH-1 → M1 → E2 → US-004..US-009
├── PH-2 → M2 → E3 → US-010..US-015
├── PH-3 → M3 → E4 → US-016..US-018
├── PH-4 → M4 → E5 → US-019..US-023
├── PH-5 → M5 → E6 → US-024..US-028
└── PH-6
    ├── M6 → E7 → US-029..US-034
    └── M7 → E8 → US-035..US-039
```

Every story's owning epic and every task's parent story are declared in the [Master Task Board](MASTER-TASK-BOARD.md). Every epic has exactly one milestone link above. Subtasks link to exactly one task; dependency edges do not change hierarchy.

## 2. Task dependency edges

An empty dependency list means the task has no task predecessor; the project approval gate still applies. All edges below point to existing task IDs.

| Task | Depends on |
|---|---|
| T-001 | — |
| T-002 | T-001 |
| T-003 | T-001, T-002 |
| T-004 | T-003 |
| T-005 | T-001 |
| T-006 | T-005 |
| T-010 | T-001, T-002 |
| T-011 | T-010 |
| T-012 | T-010 |
| T-013 | T-012 |
| T-014 | T-010 |
| T-015 | T-014 |
| T-016 | T-010 |
| T-017 | T-016 |
| T-018 | T-010 |
| T-019 | T-018 |
| T-020 | T-010 |
| T-021 | T-020 |
| T-022 | T-021 |
| T-030 | T-002 |
| T-031 | T-020, T-030 |
| T-032 | T-031 |
| T-033 | T-030 |
| T-034 | T-033 |
| T-035 | T-030 |
| T-036 | T-035 |
| T-037 | T-035 |
| T-038 | T-037 |
| T-039 | T-033, T-037 |
| T-040 | T-039 |
| T-041 | T-037, T-039, T-063, T-065, T-100, T-107 |
| T-042 | T-041 |
| T-050 | T-037, T-039 |
| T-051 | T-050 |
| T-052 | T-050, T-051 |
| T-053 | T-050 |
| T-054 | T-053 |
| T-055 | T-039, T-050 |
| T-056 | T-055 |
| T-057 | T-055, T-056 |
| T-060 | T-039, T-050 |
| T-061 | T-060 |
| T-062 | T-061 |
| T-063 | T-060 |
| T-064 | T-063 |
| T-065 | T-060 |
| T-066 | T-065 |
| T-067 | T-060 |
| T-068 | T-067 |
| T-069 | T-060 |
| T-070 | T-069 |
| T-080 | T-060 |
| T-081 | T-080 |
| T-082 | T-081 |
| T-083 | T-080, T-065 |
| T-084 | T-083 |
| T-085 | T-081 |
| T-086 | T-083 |
| T-087 | T-086 |
| T-088 | T-086 |
| T-089 | T-083 |
| T-090 | T-089 |
| T-100 | T-063, T-065 |
| T-101 | T-100 |
| T-102 | T-100, T-101 |
| T-103 | T-100 |
| T-104 | T-103 |
| T-105 | T-065 |
| T-106 | T-105 |
| T-107 | T-018, T-083, T-100 |
| T-108 | T-107 |
| T-109 | T-020, T-069 |
| T-110 | T-109 |
| T-111 | T-020, T-021 |
| T-112 | T-111 |
| T-120 | T-083 |
| T-121 | T-120 |
| T-122 | T-063, T-083 |
| T-123 | T-122 |
| T-124 | T-002, T-005, T-020 |
| T-125 | T-124 |
| T-126 | T-001, T-003 |
| T-127 | T-051, T-054, T-056, T-062, T-082, T-101, T-109, T-111 |
| T-128 | T-064, T-084, T-088, T-090, T-102, T-104, T-106, T-108, T-110, T-112, T-125, T-126, T-127, T-130 |
| T-129 | T-090, T-107, T-112, T-124, T-128, T-130 |
| T-130 | T-061, T-081, T-083, T-100, T-103, T-109, T-120, T-122 |

## 3. Critical paths and gates

```text
Approval + language/access decision
  → T-001/T-002 → T-010/T-020 → T-030/T-035/T-037/T-039
  → T-050/T-055 → T-060/T-063/T-065/T-067
  → T-080/T-083/T-086/T-089 → T-100/T-107/T-041
  → T-124/T-126/T-128/T-130/T-129 → M7 approval
```

The diagram is a high-level view; the edge table is authoritative. Where multiple items are independent, the table does not manufacture a dependency. Provider and legal readiness are external gates and are recorded separately from task-to-task edges.

## 4. Dependency validation rules

- A dependency must reference an existing task ID; story, phase, or generic phrases such as “all UI” are not task dependencies.
- No task may depend on itself, and the graph must be acyclic.
- A task is Ready only when every dependency is Done and all external/start gates are satisfied.
- Changing a task's scope or dependencies requires updating the task board, this map, and sprint assignments together.
