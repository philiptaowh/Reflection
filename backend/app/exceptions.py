class DomainError(Exception):
    """Base class for all domain errors."""
    code: int = 50000
    http_status: int = 400


class ValidationError(DomainError):
    code = 42200
    http_status = 422


class ReasonRequiredError(ValidationError):
    """Abandon / restore reason is required and must be >= 4 chars."""
    code = 42201


class EmptyModeExperienceRequiredError(ValidationError):
    """Experience is required in new_cognition mode."""
    code = 42202


class RequiredFieldError(ValidationError):
    """S/A/R or other required fields missing."""
    code = 42203


class StateConflictError(DomainError):
    """State machine conflict: double abandon / restore."""
    code = 40900
    http_status = 409


class IdempotencyConflictError(StateConflictError):
    code = 40901


class NotFoundError(DomainError):
    code = 90000
    http_status = 404
