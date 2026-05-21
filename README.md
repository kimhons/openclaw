# SentraOS Preservation Adapters Export

This branch is a workflow-free export of commit `1dfe8fef1ca6e96ae40aeaf79c3113e715a570c0` from the local OpenClaw worktree. The normal push to `origin/main` was rejected for write permissions, and pushing a mergeable upstream-based branch to the user fork was rejected because the available GitHub App token lacks workflow-update permission for upstream workflow history. This export branch intentionally contains only the SentraOS implementation files and a patch file so the completed work is available remotely without updating `.github/workflows`.

Apply `sentraos-preservation-adapters.patch` to an OpenClaw checkout at upstream commit `b79effefee925d26ed7aea44afd6dfcdc20a2992`, or copy the included files into the matching paths.
