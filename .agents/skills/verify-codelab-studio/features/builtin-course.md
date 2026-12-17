# Open the built-in courses

Camp Home opens the bundled Course Packs directly in the Three-Column Workshop. Start with Go / GoFrame for the save and restart journey.

## Sub-features

- Open the built-in Go course from Camp Home's hero card, **我的课程** list, or **课程库** view.
- Enter the Workshop with read-only **练习说明** open on the right and the **选择工作区** gate card (`WorkshopGateCard`) in the center before binding a local folder.
- Filter built-in courses by language (**Go**, **JS/TS**, **Python**, **Java**) using the custom `Select` controls.

## How to get to it (user POV)

On a fresh **学习概览** (**Overview**) screen, click **开始练习** (**Start**) on the mountain hero card, or click **Go 与 GoFrame 开发实践** under **我的课程**. You can also open **课程库** (**Catalog**) in the left sidebar or use `⌘K` Quick Find to open the same manual.

## Driving it with the desktop window

- Start from an empty data directory and a ready CodeLab Studio window showing Camp Home. Capture `01-camp-home.png` with the hero card and **开始练习** button visible.
- Click **开始练习** (or **Go 与 GoFrame 开发实践**). Confirm the Workshop opens in its dark theme, landing on the first incomplete exercise (`练习 0：写清楚系统的规则`), with **练习说明** visible in the right pane and the center gate card showing **内置课程包** and **选择工作区** (**Choose Workspace**). Capture `02-course-gate.png`.
- Click **返回首页** (`workshop-back-home`) in the Workshop top-left bar to verify returning to Camp Home, then open **Go 与 GoFrame 开发实践** again from **我的课程** or **课程库** and confirm the same gate card appears.

## Check the language filters

After the Go save and restart journey, return to Camp Home and open **课程库** (**Catalog**) (or use the filter `Select` in **我的课程**). Select **JS/TS**, **Python**, and **Java** in turn via the custom **按编程语言筛选** dropdown. For each language, capture the filtered row and click it. Confirm Exercise 1 opens in the Workshop beside the **选择工作区** gate card. Bind a separate scratch folder for each [Checks recipe](exercise-checks.md) before returning home. The cards are **TypeScript 数据流水线实战**, **Python 数据清洗与订单统计**, and **Java 21 并发限流器实战**.

## Gotchas

- Once a recent Workspace exists for a course, clicking the hero CTA (**继续练习** / **Continue**) or that course's row on Camp Home binds the most recent Workspace directly instead of showing the **选择工作区** gate card. Use fresh app data for first-time gate verification.
- The checkout defaults to Simplified Chinese. English labels refer to the same controls after changing **界面语言** in **设置** → **编辑器与桌面**.

[Camp Home](../../../../src/components/camp/CampHome.tsx) · [Camp Course List](../../../../src/components/camp/CampCourseList.tsx) · [Workshop Gate Card](../../../../src/components/workshop/WorkshopGateCard.tsx)
