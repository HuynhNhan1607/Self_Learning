# Integrator 0.2.0 • Cài bằng Copilot Agent

Đặt file này **cạnh setup.py và selftest.py** trong bộ cài đã giải nén. Mở thư mục gốc chứa project và self_doc trong VS Code. Đính kèm file này vào Copilot Agent rồi gửi câu sau.

> Đọc SETUP.md và cài Integrator vào workspace hiện tại. Chỉ setup và kiểm tra, chưa quét project. Báo kết quả bằng tiếng Việt.

## Instructions for Copilot Agent

Perform installation when the user asks. Keep this task local. No network, packages, admin rights, Git operations, project discovery, build, pipeline, hardware access or reading project contents. Do not alter SWC-Code, SWC-Learn or existing job data.

1. Resolve KIT as the folder containing this attached document and setup.py, selftest.py, payload/ and example/plan.json. If this is a standalone attachment, locate the extracted Integrator_0.2.0 folder within self_doc. Handle nested extraction or spaces. If several kits match, prefer the one beside this file. Do not guess between different versions.
2. Resolve ROOT as the open workspace directory containing self_doc and the project. When KIT is below self_doc, use the parent of that self_doc as ROOT. Do not use the kit, self_doc or a nested source repo as the destination. Stop on ambiguity and report candidate roots.
3. In PowerShell use quoted absolute paths for KIT and ROOT. Check python -I -B -c "import sys; print(sys.version); sys.exit(sys.version_info < (3,9))" or use py -3 instead of python if needed. Require Python 3.9 or newer. Do not install Python. Run each command separately, checking its exit code before continuing. Use the actual paths resolved above. The example commands below assume the terminal is in ROOT and the standard folder layout.
4. Run selftest.py. Continue only after exit code zero and the final line OK  Integrator 0.2.0. The test creates a synthetic temporary project.
5. Run setup.py with ROOT as its one positional argument. If already installed, proceed to verification. If a custom directory is detected, preserve it and explain which directory blocked setup. Never pass --replace-custom automatically.
6. Verify both installed SKILL.md files exist in ROOT/.github/skills/integrator and ROOT/.github/skills/ci-job. Check the installed helper with --help only. If a command fails, report the failing step and a concise sanitized error. Do not claim success based on the temporary self-test alone.
7. Report the installed or unchanged version, destination, test result and backup path if printed. Remind the user to open a new Agent chat. The first command after setup is /integrator discover when the user is ready. Stop here.

## Lệnh dự phòng cho PowerShell

Nếu Copilot không thể chạy Terminal, mở PowerShell tại thư mục gốc chứa self_doc. Chạy từng dòng, chỉ tiếp tục khi bước trước thành công. Thay python bằng py -3 nếu cần. Nếu thư mục giải nén khác ví dụ, chỉnh dòng đầu tiên.

```powershell
$kit = ".\self_doc\Integrator_0.2.0"
python -I -B "$kit\selftest.py"
python -I -B "$kit\setup.py" "."
Test-Path ".\.github\skills\integrator\SKILL.md"
Test-Path ".\.github\skills\ci-job\SKILL.md"
python -I -B ".\.github\skills\integrator\scripts\main.py" --help
```

Hai dòng Test-Path cần trả về True. Dòng cuối phải in danh sách lệnh. Hướng dẫn sử dụng chi tiết nằm trong README_VI.md.
