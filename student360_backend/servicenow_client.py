"""Reusable HTTP client for the ServiceNow REST Table API."""

from __future__ import annotations

from typing import Any
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry


class ServiceNowError(RuntimeError):
    """Base exception for ServiceNow API failures."""

    def __init__(self, message: str, status_code: int = 502, code: str = "SERVICENOW_ERROR") -> None:
        super().__init__(message)
        self.status_code = status_code
        self.code = code


class ServiceNowNotFoundError(ServiceNowError):
    """Raised when a ServiceNow record or table is not found (404)."""

    def __init__(self, message: str = "Requested ServiceNow record was not found.") -> None:
        super().__init__(message, status_code=404, code="NOT_FOUND")


class ServiceNowAuthError(ServiceNowError):
    """Raised when ServiceNow authentication or ACL authorization fails (401/403)."""

    def __init__(self, message: str, status_code: int = 401) -> None:
        super().__init__(message, status_code=status_code, code="SERVICENOW_AUTH_ERROR")


class ServiceNowBadRequestError(ServiceNowError):
    """Raised when ServiceNow rejects a payload or query (400)."""

    def __init__(self, message: str) -> None:
        super().__init__(message, status_code=400, code="SERVICENOW_BAD_REQUEST")


class ServiceNowClient:
    """Thread-safe ServiceNow REST Table API client with retry/backoff."""

    def __init__(
        self,
        instance_url: str,
        username: str,
        password: str,
        timeout: float = 15.0,
        max_retries: int = 3,
    ) -> None:
        self._base_url = instance_url.rstrip("/")
        self._timeout = timeout
        self._session = requests.Session()
        self._session.auth = (username, password)
        self._session.headers.update(
            {
                "Content-Type": "application/json",
                "Accept": "application/json",
            }
        )

        retry_strategy = Retry(
            total=max_retries,
            backoff_factor=0.5,
            status_forcelist=(429, 502, 503, 504),
            allowed_methods=("GET", "PATCH"),
            raise_on_status=False,
        )
        adapter = HTTPAdapter(max_retries=retry_strategy)
        self._session.mount("https://", adapter)
        self._session.mount("http://", adapter)

    def _table_url(self, table: str, sys_id: str | None = None) -> str:
        url = f"{self._base_url}/api/now/table/{table}"
        return f"{url}/{sys_id}" if sys_id else url

    def _handle_response(self, response: requests.Response, expected_status: int) -> Any:
        if response.status_code == expected_status:
            try:
                body = response.json()
            except ValueError as exc:
                raise ServiceNowError("ServiceNow returned invalid JSON.", status_code=502) from exc
            return body.get("result")

        detail = ""
        try:
            err_body = response.json()
            if isinstance(err_body, dict) and isinstance(err_body.get("error"), dict):
                detail = str(err_body["error"].get("message") or "")
        except ValueError:
            detail = ""

        if response.status_code == 400:
            raise ServiceNowBadRequestError(detail or "ServiceNow rejected the request payload.")
        if response.status_code == 401:
            raise ServiceNowAuthError("ServiceNow authentication failed. Check SN_API_USER/SN_API_PASSWORD.", 401)
        if response.status_code == 403:
            raise ServiceNowAuthError("ServiceNow denied access (ACL/role restriction).", 403)
        if response.status_code == 404:
            raise ServiceNowNotFoundError(detail or "ServiceNow record not found.")
        if response.status_code >= 500:
            raise ServiceNowError(
                f"ServiceNow server error ({response.status_code}).",
                status_code=502,
                code="SERVICENOW_UPSTREAM_ERROR",
            )
        raise ServiceNowError(
            f"Unexpected ServiceNow status {response.status_code}.",
            status_code=502,
            code="SERVICENOW_UNEXPECTED_STATUS",
        )

    def get_record(
        self,
        table: str,
        sys_id: str,
        sysparm_fields: str | None = None,
        display_value: str = "all",
    ) -> dict[str, Any]:
        """Fetch a single record by sys_id."""
        params: dict[str, str] = {"sysparm_display_value": display_value}
        if sysparm_fields:
            params["sysparm_fields"] = sysparm_fields
        try:
            resp = self._session.get(self._table_url(table, sys_id), params=params, timeout=self._timeout)
        except requests.RequestException as exc:
            raise ServiceNowError("Failed to connect to ServiceNow.", status_code=502) from exc
        result = self._handle_response(resp, expected_status=200)
        return result if isinstance(result, dict) else {}

    def query_records(
        self,
        table: str,
        sysparm_query: str | None = None,
        sysparm_fields: str | None = None,
        sysparm_limit: int = 20,
        display_value: str = "all",
    ) -> list[dict[str, Any]]:
        """Query records from a ServiceNow table."""
        params: dict[str, str | int] = {
            "sysparm_limit": sysparm_limit,
            "sysparm_display_value": display_value,
        }
        if sysparm_query:
            params["sysparm_query"] = sysparm_query
        if sysparm_fields:
            params["sysparm_fields"] = sysparm_fields

        try:
            resp = self._session.get(self._table_url(table), params=params, timeout=self._timeout)
        except requests.RequestException as exc:
            raise ServiceNowError("Failed to connect to ServiceNow.", status_code=502) from exc
        result = self._handle_response(resp, expected_status=200)
        return result if isinstance(result, list) else []

    def create_record(
        self,
        table: str,
        payload: dict[str, Any],
        display_value: str = "all",
    ) -> dict[str, Any]:
        """Create a new record via POST (expects HTTP 201)."""
        params = {"sysparm_display_value": display_value}
        try:
            resp = self._session.post(
                self._table_url(table),
                json=payload,
                params=params,
                timeout=self._timeout,
            )
        except requests.RequestException as exc:
            raise ServiceNowError("Failed to connect to ServiceNow.", status_code=502) from exc
        result = self._handle_response(resp, expected_status=201)
        return result if isinstance(result, dict) else {}

    def update_record(
        self,
        table: str,
        sys_id: str,
        payload: dict[str, Any],
        display_value: str = "all",
    ) -> dict[str, Any]:
        """Update an existing record via PATCH (expects HTTP 200)."""
        params = {"sysparm_display_value": display_value}
        try:
            resp = self._session.patch(
                self._table_url(table, sys_id),
                json=payload,
                params=params,
                timeout=self._timeout,
            )
        except requests.RequestException as exc:
            raise ServiceNowError("Failed to connect to ServiceNow.", status_code=502) from exc
        result = self._handle_response(resp, expected_status=200)
        return result if isinstance(result, dict) else {}
