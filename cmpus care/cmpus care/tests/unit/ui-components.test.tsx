import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Button } from "@/components/ui/button";
import { StatusBadge, UrgencyBadge } from "@/components/ui/badge";
import { EmptyState, ErrorBanner } from "@/components/ui/states";

describe("CampusCare AI Design System & Accessibility Components", () => {
  it("renders accessible button loading state and disables clicks", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Submit Request
      </Button>
    );
    const btn = screen.getByRole("button", { name: /Submit Request/i });
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("renders supportive non-alarming status and urgency badges", () => {
    render(
      <div>
        <StatusBadge status="appointment_scheduled" />
        <UrgencyBadge urgency="Medium" />
      </div>
    );
    expect(screen.getByText("Appointment Set")).toBeInTheDocument();
    expect(screen.getByText("Timely (Medium)")).toBeInTheDocument();
  });

  it("renders accessible alert role on ErrorBanner and triggers retry", () => {
    const retry = vi.fn();
    render(<ErrorBanner message="Could not reach server." onRetry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Could not reach server.");
    fireEvent.click(screen.getByRole("button", { name: /Try again/i }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("renders friendly empty state with optional action", () => {
    const action = vi.fn();
    render(
      <EmptyState
        title="No requests yet"
        description="Start a support request anytime."
        actionLabel="Get Help"
        onAction={action}
      />
    );
    expect(screen.getByText("No requests yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Get Help" }));
    expect(action).toHaveBeenCalledTimes(1);
  });
});
