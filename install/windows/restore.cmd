@echo off
python "%~dp0..\..\inline-patch\patch.py" --target windows --restore %*
