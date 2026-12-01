# Source this POSIX sh helper from post-checkout, which Git runs at the worktree root:
#   set -eu
#   . ./scripts/worktree-checkout.sh
#   skip_unless_initial_linked_worktree_checkout "$@"
#
# Returns on the initial checkout of a linked worktree. On other checkouts it
# prints a skip reason and exits the calling hook successfully. Call it directly
# under `set -e` so a failed Git lookup stops the hook rather than starting setup.
skip_unless_initial_linked_worktree_checkout() {
  # Git passes the previous HEAD, new HEAD, and checkout kind. Only an initial
  # checkout has a nonempty, all-zero previous HEAD, regardless of hash length.
  case "${1-}" in
    ''|*[!0]*)
      printf '%s\n' '[setup] Skipping ordinary checkout.'
      exit 0
      ;;
  esac

  # Git uses 1 for a branch checkout and 0 for a file checkout.
  if [ "${3-}" != 1 ]; then
    printf '%s\n' '[setup] Skipping file checkout.'
    exit 0
  fi

  # A fresh clone also starts with an all-zero previous HEAD. Only a linked
  # worktree has a Git directory distinct from the repository's common one.
  git_dir=$(git rev-parse --absolute-git-dir)
  common_dir=$(git rev-parse --path-format=absolute --git-common-dir)
  if [ "$git_dir" = "$common_dir" ]; then
    printf '%s\n' '[setup] Skipping primary checkout.'
    exit 0
  fi
}
