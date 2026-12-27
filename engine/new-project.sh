#!/bin/sh
# Makes a project's folders. Usage: sh new-project.sh "/path/to/Videos" "Winter trip"
set -e
[ -d "$1" ] && [ -n "${2:-}" ] || { echo 'Usage: sh new-project.sh "/path/to/Videos" "Project name"'; exit 1; }
case "$2" in */*|.*) echo "The name can't contain / or start with a dot"; exit 1;; esac
P="$1/projects/$2"; [ -e "$P" ] && { echo "There is already a project called $2"; exit 1; }
mkdir -p "$P/01_raw" "$P/02_references" "$P/03_drafts" "$P/04_exports"; echo "$P"
