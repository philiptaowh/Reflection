def format_restore_experience(abandoned_reason: str, restored_reason: str) -> str:
    """Format the merged experience text for restore audit log.

    Locked format from PRD §5.3:
      [放弃原因] {abandoned_reason}
      [恢复原因] {restored_reason}
    """
    return f"[放弃原因] {abandoned_reason}\n[恢复原因] {restored_reason}"


def build_source_snapshot(situation: str, analysis: str, result: str) -> str:
    """Build source_text snapshot from S/A/R fields for new_cognition mode."""
    return f"S:\n{situation}\n\nA:\n{analysis}\n\nR:\n{result}"
