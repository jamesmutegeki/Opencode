import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InquiryDialog } from "@/components/residence/inquiry-dialog";

afterEach(() => {
  vi.restoreAllMocks();
});

async function fillValidInquiry(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Name"), "Ada Lovelace");
  await user.type(screen.getByLabelText("Email address"), "ada@example.com");
  fireEvent.change(screen.getByLabelText("Arrival date"), {
    target: { value: "2027-04-10" },
  });
  fireEvent.change(screen.getByLabelText("Departure date"), {
    target: { value: "2027-04-14" },
  });
  fireEvent.change(screen.getByLabelText("Number of guests"), {
    target: { value: "2" },
  });
}

describe("InquiryDialog", () => {
  it("opens an accessible inquiry dialog", async () => {
    const user = userEvent.setup();
    render(<InquiryDialog />);

    await user.click(screen.getByRole("button", { name: "Ask about dates" }));

    expect(screen.getByRole("dialog", { name: "Ask about dates" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Tell us when you plan to visit. This demo keeps every answer on this device.",
      ),
    ).toBeInTheDocument();
  });

  it("shows inline errors and focuses the first invalid field", async () => {
    const user = userEvent.setup();
    render(<InquiryDialog />);

    await user.click(screen.getByRole("button", { name: "Ask about dates" }));
    await user.click(screen.getByRole("button", { name: "Check availability" }));

    expect(await screen.findByText("Name is required")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveFocus();
    expect(screen.getByLabelText("Name")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Name")).toHaveAccessibleDescription(/Name is required/);
  });

  it.each([
    {
      field: "Email address",
      message: "Enter a valid email address",
      prepare: async (user: ReturnType<typeof userEvent.setup>) => {
        const email = screen.getByLabelText("Email address");
        await user.clear(email);
        await user.type(email, "not-an-email");
      },
    },
    {
      field: "Number of guests",
      message: "Too small: expected number to be >=1",
      prepare: async () => {
        fireEvent.change(screen.getByLabelText("Number of guests"), {
          target: { value: "0" },
        });
      },
    },
    {
      field: "Number of guests",
      message: "Too big: expected number to be <=20",
      prepare: async () => {
        fireEvent.change(screen.getByLabelText("Number of guests"), {
          target: { value: "21" },
        });
      },
    },
    {
      field: "Departure date",
      message: "Departure must be after arrival",
      prepare: async () => {
        fireEvent.change(screen.getByLabelText("Departure date"), {
          target: { value: "2027-04-08" },
        });
      },
    },
  ])("shows the $message error on $field", async ({ field, message, prepare }) => {
    const user = userEvent.setup();
    render(<InquiryDialog />);

    await user.click(screen.getByRole("button", { name: "Ask about dates" }));
    await fillValidInquiry(user);
    await prepare(user);
    await user.click(screen.getByRole("button", { name: "Check availability" }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText(field)).toHaveAttribute("aria-invalid", "true");
  });

  it("shows a local-only confirmation without transmitting or storing data", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const storageSpy = vi.spyOn(Storage.prototype, "setItem");
    const user = userEvent.setup();
    render(<InquiryDialog />);

    await user.click(screen.getByRole("button", { name: "Ask about dates" }));
    await user.type(screen.getByLabelText("Name"), "Ada Lovelace");
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    fireEvent.change(screen.getByLabelText("Arrival date"), {
      target: { value: "2027-04-10" },
    });
    fireEvent.change(screen.getByLabelText("Departure date"), {
      target: { value: "2027-04-14" },
    });
    fireEvent.change(screen.getByLabelText("Number of guests"), {
      target: { value: "2" },
    });
    await user.click(screen.getByRole("button", { name: "Check availability" }));

    expect(
      await screen.findByText(/this demonstration does not send your inquiry/i),
    ).toBeInTheDocument();
    const confirmationHeading = screen.getByRole("heading", { name: "Dates noted" });
    expect(confirmationHeading).toHaveFocus();
    expect(confirmationHeading).toHaveClass("focus:ring-3");
    expect(screen.queryByLabelText("Name")).not.toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(storageSpy).not.toHaveBeenCalled();
  });

  it("resets the form after closing and restores focus to the trigger", async () => {
    const user = userEvent.setup();
    render(<InquiryDialog />);
    const trigger = screen.getByRole("button", { name: "Ask about dates" });

    await user.click(trigger);
    await user.type(screen.getByLabelText("Name"), "Ada");
    await user.click(screen.getByRole("button", { name: "Close" }));

    await waitFor(() => expect(trigger).toHaveFocus());
    await user.click(trigger);
    expect(screen.getByLabelText("Name")).toHaveValue("");
  });
});
