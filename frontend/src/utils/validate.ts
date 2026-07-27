export interface LogValidationResult {
  valid: boolean;
  error: string | null;
}

export function validateLog(
  situation: string,
  analysis: string,
  result: string,
  experience: string | null,
  isNewCognition: boolean,
  cognitionTitle?: string | null,
): LogValidationResult {
  if (!situation.trim() || !analysis.trim() || !result.trim()) {
    return { valid: false, error: 'workshop.toast.required_field' };
  }
  if (isNewCognition) {
    if (!experience || !experience.trim()) {
      return { valid: false, error: 'workshop.toast.new_cognition_requires_experience' };
    }
    if (!cognitionTitle || !cognitionTitle.trim()) {
      return { valid: false, error: 'workshop.toast.cognition_title_required' };
    }
    if (cognitionTitle.trim().length > 120) {
      return { valid: false, error: 'workshop.toast.cognition_title_required' };
    }
  }
  return { valid: true, error: null };
}

export function validateReason(reason: string): boolean {
  return reason.trim().length >= 4;
}
