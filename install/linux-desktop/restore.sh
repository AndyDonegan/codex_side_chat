#!/bin/sh
exec python3 "$(dirname "$0")/../../inline-patch/patch.py" --target linux-desktop --restore "$@"
