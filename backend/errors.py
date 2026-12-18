"""The errors the API can return. Each one has a message a person can read."""

from fastapi.responses import JSONResponse


class ApiError(Exception):
    def __init__(self, status: int, message: str, fields: dict[str, str] | None = None):
        super().__init__(message)
        self.status = status
        self.message = message
        self.fields = fields or {}

    def response(self) -> JSONResponse:
        return JSONResponse({"message": self.message, "fields": self.fields}, self.status)


def missing(kind: str) -> ApiError:
    return ApiError(404, f"This {kind} doesn't exist. It may have been deleted.")


def wrong(fields: dict[str, str]) -> ApiError:
    """For wrong values. Each message is shown beside its field."""
    return ApiError(422, "Some details need changing before this can be saved.", fields)


def out_of_date(message: str) -> ApiError:
    return ApiError(409, message)
