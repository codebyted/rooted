import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PasswordInput } from "@/components/shared/password-input";
import { ChoiceChips } from "@/components/shared/choice-chips";
import { EmptyState } from "@/components/shared/empty-state";
import { Field, fieldAria } from "@/components/shared/field";
import { PassageField } from "@/components/admin/passage-field";
import { BookOpen } from "lucide-react";

describe("PasswordInput", () => {
  it("toggles visibility with an accessible button", async () => {
    render(<PasswordInput aria-label="Password" defaultValue="secret12" />);
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("ChoiceChips", () => {
  function Harness({ max }: { max?: number }) {
    const [value, setValue] = useState<string[]>([]);
    return <ChoiceChips label="Interests" options={["Gospels", "Prayer", "Psalms"]} value={value} onChange={setValue} max={max} />;
  }

  it("selects and deselects options", async () => {
    render(<Harness />);
    const gospels = screen.getByRole("button", { name: "Gospels" });
    await userEvent.click(gospels);
    expect(gospels).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(gospels);
    expect(gospels).toHaveAttribute("aria-pressed", "false");
  });

  it("respects the maximum", async () => {
    render(<Harness max={1} />);
    await userEvent.click(screen.getByRole("button", { name: "Gospels" }));
    await userEvent.click(screen.getByRole("button", { name: "Prayer" }));
    expect(screen.getByRole("button", { name: "Prayer" })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("Field", () => {
  it("links the error message to the control", () => {
    render(
      <Field id="title" label="Title" error="Title is required">
        <input {...fieldAria("title", "Title is required")} />
      </Field>,
    );
    const input = screen.getByLabelText("Title");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Title is required");
    expect(screen.getByRole("alert")).toHaveTextContent("Title is required");
  });
});

describe("EmptyState", () => {
  it("renders its title, description and action", () => {
    render(<EmptyState icon={BookOpen} title="No studies yet" description="Create one" action={<button type="button">New</button>} />);
    expect(screen.getByRole("heading", { name: "No studies yet" })).toBeInTheDocument();
    expect(screen.getByText("Create one")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New" })).toBeInTheDocument();
  });
});

describe("PassageField", () => {
  it("parses a typed reference and reports it back", async () => {
    const onChange = vi.fn();
    render(<PassageField initial={null} onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Passage"), "jn 15:1-11");
    expect(screen.getByText("John 15:1–11")).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith({ bookId: 43, chapterStart: 15, verseStart: 1, chapterEnd: null, verseEnd: 11 });
  });

  it("explains an unreadable reference", async () => {
    const onChange = vi.fn();
    render(<PassageField initial={null} onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Passage"), "the vine");
    expect(screen.getByRole("alert")).toHaveTextContent("We couldn't read that reference");
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});
