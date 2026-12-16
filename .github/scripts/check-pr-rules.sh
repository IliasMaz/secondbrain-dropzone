#!/usr/bin/env bash
set -euo pipefail

head_ref="${HEAD_REF:?HEAD_REF is required}"
title="${PR_TITLE:?PR_TITLE is required}"
base_ref="${BASE_REF:?BASE_REF is required}"

if [[ ! "$head_ref" =~ ^SCRUM-([0-9]+)-[a-z0-9-]+$ ]]; then
  echo "Branch '${head_ref}' must match ^SCRUM-[0-9]+-[a-z0-9-]+$"
  exit 1
fi

key="${BASH_REMATCH[1]}"

if [[ ! "$title" =~ ^SCRUM-([0-9]+):\ .+ ]]; then
  echo "PR title must look like 'SCRUM-<n>: summary'. Got: ${title}"
  exit 1
fi

title_key="${BASH_REMATCH[1]}"
if [[ "$title_key" != "$key" ]]; then
  echo "PR title key SCRUM-${title_key} does not match branch key SCRUM-${key}."
  exit 1
fi

echo "Checking commits on ${head_ref} that are not in ${base_ref}."

git fetch origin "${base_ref}"

# Merge commits are excluded so merging main, or a parent ticket branch, does not fail this check.
mapfile -t subjects < <(git log --no-merges --format=%s "origin/${base_ref}..HEAD")

if [[ ${#subjects[@]} -eq 0 ]]; then
  echo "Pull request has no commits to check."
  exit 1
fi

failed=0
for subject in "${subjects[@]}"; do
  if [[ ! "$subject" =~ ^SCRUM-${key}:\  ]]; then
    echo "Commit subject must start with 'SCRUM-${key}: '. Got: ${subject}"
    failed=1
  fi
done

exit "${failed}"
