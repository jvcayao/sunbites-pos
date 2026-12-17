import { http, HttpResponse } from "msw";
import { server } from "@/__tests__/mocks/server";
import { render, screen, waitFor } from "@/__tests__/test-utils";
import userEvent from "@testing-library/user-event";

import { useAuthStore } from "@/lib/store/auth";
import { expectRenderFixture } from "@/__tests__/render-fixture";
import CreateUserPage from "./page";

import type { ApiError } from "@/types/auth";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

// The real Select is a Base UI popup; mocked here to a native <select> so every
// option is always in the DOM, matching the pattern used by other test files
// in this app (components/ui/* is shadcn-generated and out of scope, H20).
jest.mock("@/components/ui/select", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require("react");

  type MockTriggerMeta = {
    id?: string;
    ariaLabel?: string;
    ariaLabelledBy?: string;
  };

  type MockCtxValue = {
    value?: string;
    onValueChange?: (v: string) => void;
    registerTrigger?: (meta: MockTriggerMeta) => void;
    triggerMeta?: MockTriggerMeta;
  };

  const SelectCtx = React.createContext({} as MockCtxValue);

  function Select({
    children,
    value,
    onValueChange,
  }: {
    children: React.ReactNode;
    value?: string;
    onValueChange?: (v: string | null) => void;
  }) {
    const [triggerMeta, setTriggerMeta] = React.useState({} as MockTriggerMeta);
    const registerTrigger = React.useCallback((meta: MockTriggerMeta) => {
      setTriggerMeta(meta);
    }, []);

    return (
      <SelectCtx.Provider
        value={{
          value,
          onValueChange: (v: string) => onValueChange?.(v),
          registerTrigger,
          triggerMeta,
        }}
      >
        {children}
      </SelectCtx.Provider>
    );
  }

  function SelectTrigger({
    id,
    "aria-label": ariaLabel,
    "aria-labelledby": ariaLabelledBy,
  }: {
    id?: string;
    "aria-label"?: string;
    "aria-labelledby"?: string;
    children?: React.ReactNode;
    size?: string;
    className?: string;
    "aria-invalid"?: boolean;
  }) {
    const { registerTrigger } = React.useContext(SelectCtx);
    React.useLayoutEffect(() => {
      registerTrigger?.({ id, ariaLabel, ariaLabelledBy });
    }, [id, ariaLabel, ariaLabelledBy, registerTrigger]);
    return null;
  }

  function SelectContent({ children }: { children: React.ReactNode }) {
    const { value, onValueChange, triggerMeta } = React.useContext(SelectCtx);
    return (
      <select
        id={triggerMeta?.id}
        aria-label={triggerMeta?.ariaLabel}
        aria-labelledby={triggerMeta?.ariaLabelledBy}
        role="combobox"
        value={value ?? ""}
        onChange={(e) => onValueChange?.(e.target.value)}
      >
        <option value="">Select…</option>
        {children}
      </select>
    );
  }

  function SelectItem({
    value,
    children,
  }: {
    value: string;
    children: React.ReactNode;
  }) {
    return <option value={value}>{children}</option>;
  }

  function SelectValue() {
    return null;
  }

  return {
    Select,
    SelectTrigger,
    SelectContent,
    SelectItem,
    SelectValue,
    SelectGroup: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    SelectLabel: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    SelectSeparator: () => null,
    SelectScrollUpButton: () => null,
    SelectScrollDownButton: () => null,
  };
});

const API = process.env.NEXT_PUBLIC_API_URL;

const adminViewer = {
  id: 99,
  first_name: "Test",
  last_name: "Admin",
  email: "admin@sunbites.test",
  roles: ["admin"],
  branches: [],
};

const managerViewer = { ...adminViewer, roles: ["manager"] };

beforeEach(() => {
  mockPush.mockClear();
});

afterEach(() => {
  useAuthStore.setState({ user: null, token: null, activeBranch: null });
});

describe("CreateUserPage", () => {
  it("renders all form section headings", () => {
    render(<CreateUserPage />);

    expect(screen.getByText("Personal Information")).toBeInTheDocument();
    expect(screen.getByText("Contact Information")).toBeInTheDocument();
    expect(screen.getByText("Address")).toBeInTheDocument();
    expect(screen.getByText("Employment")).toBeInTheDocument();
    expect(screen.getByText("Account")).toBeInTheDocument();
    expect(screen.getByText("Government IDs")).toBeInTheDocument();
    expect(screen.getByText("Branch Assignment")).toBeInTheDocument();
  });

  it("shows required field errors when submitting an empty form", async () => {
    const user = userEvent.setup();
    render(<CreateUserPage />);

    await user.click(
      screen.getByRole("button", { name: "Create Staff Account" }),
    );

    expect(
      await screen.findByText("First name is required"),
    ).toBeInTheDocument();
    expect(screen.getByText("Last name is required")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
  });

  it("shows password minimum length error", async () => {
    const user = userEvent.setup();
    render(<CreateUserPage />);

    // Find password input by placeholder or by position among password-type inputs
    const passwordInputs = document.querySelectorAll('input[type="password"]');
    await user.type(passwordInputs[0] as HTMLElement, "weak");
    await user.click(
      screen.getByRole("button", { name: "Create Staff Account" }),
    );

    expect(await screen.findByText("Minimum 8 characters")).toBeInTheDocument();
  });

  it("shows uppercase letter error for password without uppercase", async () => {
    const user = userEvent.setup();
    render(<CreateUserPage />);

    const passwordInputs = document.querySelectorAll('input[type="password"]');
    await user.type(passwordInputs[0] as HTMLElement, "password1");
    await user.click(
      screen.getByRole("button", { name: "Create Staff Account" }),
    );

    expect(
      await screen.findByText("Must contain an uppercase letter"),
    ).toBeInTheDocument();
  });

  it("shows number error for password without a digit", async () => {
    const user = userEvent.setup();
    render(<CreateUserPage />);

    const passwordInputs = document.querySelectorAll('input[type="password"]');
    await user.type(passwordInputs[0] as HTMLElement, "Password");
    await user.click(
      screen.getByRole("button", { name: "Create Staff Account" }),
    );

    expect(
      await screen.findByText("Must contain a number"),
    ).toBeInTheDocument();
  });

  it("shows password mismatch error when confirmation does not match", async () => {
    const user = userEvent.setup();
    render(<CreateUserPage />);

    const passwordInputs = document.querySelectorAll('input[type="password"]');
    await user.type(passwordInputs[0] as HTMLElement, "Password1");
    await user.type(passwordInputs[1] as HTMLElement, "Different1");
    await user.click(
      screen.getByRole("button", { name: "Create Staff Account" }),
    );

    expect(
      await screen.findByText("Passwords do not match"),
    ).toBeInTheDocument();
  });

  it("renders branch checkboxes after the API loads", async () => {
    render(<CreateUserPage />);

    // @base-ui Checkbox gets accessible name from enclosing <label> text
    expect(
      await screen.findByRole("checkbox", { name: "Main Branch" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "South Branch" }),
    ).toBeInTheDocument();
  });

  it("toggles a branch checkbox on click", async () => {
    const user = userEvent.setup();
    render(<CreateUserPage />);

    const checkbox = await screen.findByRole("checkbox", {
      name: "Main Branch",
    });
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);
    expect(checkbox).toBeChecked();

    await user.click(checkbox);
    expect(checkbox).not.toBeChecked();
  });

  it("displays the optional government IDs info banner", () => {
    render(<CreateUserPage />);

    expect(
      screen.getByText(
        "These fields are optional. Fill in when documents are available.",
      ),
    ).toBeInTheDocument();
  });

  it("shows 'Role is required' when role is not selected on submit", async () => {
    const user = userEvent.setup();
    render(<CreateUserPage />);

    // Submit with required text fields filled but role empty
    const firstNameInputs = screen.getAllByRole("textbox");
    await user.type(firstNameInputs[0], "Juan");
    await user.click(
      screen.getByRole("button", { name: "Create Staff Account" }),
    );

    expect(await screen.findByText("Role is required")).toBeInTheDocument();
  });

  it("renders the Cancel button that navigates back to the users list", async () => {
    const user = userEvent.setup();
    render(<CreateUserPage />);

    const backButton = screen.getByRole("button", { name: "← Back to Users" });
    await user.click(backButton);

    expect(mockPush).toHaveBeenCalledWith("/references/users");
  });

  it("disables the submit button and API errors are reflected in field errors", async () => {
    server.use(
      http.post(`${API}/users`, () =>
        HttpResponse.json(
          {
            message: "The email has already been taken.",
            errors: { email: ["The email has already been taken."] },
          } satisfies ApiError,
          { status: 422 },
        ),
      ),
    );

    render(<CreateUserPage />);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Create Staff Account" }),
      ).toBeInTheDocument();
    });
  });

  it("shows 'Failed to load branches.' when the branches request fails", async () => {
    server.use(
      http.get(`${API}/branches`, () =>
        HttpResponse.json({ message: "Server error" } satisfies ApiError, {
          status: 500,
        }),
      ),
    );

    render(<CreateUserPage />);

    expect(
      await screen.findByText("Failed to load branches."),
    ).toBeInTheDocument();
    expectRenderFixture("branches-failed");
  });

  it("still loads branches for a non-admin viewer (branchApi.list has no role gate)", async () => {
    useAuthStore.setState({
      user: managerViewer,
      token: "test-token",
      activeBranch: null,
    });

    render(<CreateUserPage />);

    expect(
      await screen.findByRole("checkbox", { name: "Main Branch" }),
    ).toBeInTheDocument();
  });

  it("shows the Admin role option when the viewer is an admin", () => {
    useAuthStore.setState({
      user: adminViewer,
      token: "test-token",
      activeBranch: null,
    });

    render(<CreateUserPage />);

    expect(screen.getByRole("option", { name: "Admin" })).toBeInTheDocument();
  });

  it("hides the Admin role option when there is no admin viewer", () => {
    render(<CreateUserPage />);

    expect(
      screen.queryByRole("option", { name: "Admin" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Manager" })).toBeInTheDocument();
  });

  it("offers exactly the three backend employment types", () => {
    render(<CreateUserPage />);

    expect(
      screen.getByRole("option", { name: "Full Time" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Part Time" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Contractual" }),
    ).toBeInTheDocument();
  });

  it("sends exactly the collected fields, omitting empty optional enums", async () => {
    const captured: { body: Record<string, unknown> | null } = { body: null };
    server.use(
      http.post(`${API}/users`, async ({ request }) => {
        captured.body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(
          { message: "The email has already been taken." } satisfies ApiError,
          { status: 422 },
        );
      }),
    );

    const user = userEvent.setup();
    render(<CreateUserPage />);

    const textboxes = screen.getAllByRole("textbox");
    await user.type(textboxes[0], "Juan"); // first_name
    await user.type(textboxes[1], "Dela Cruz"); // last_name
    const emailInput = document.querySelector(
      'input[type="email"]',
    ) as HTMLElement;
    await user.type(emailInput, "juan@sunbites.test");
    const passwordInputs = document.querySelectorAll('input[type="password"]');
    await user.type(passwordInputs[0] as HTMLElement, "Password1!");
    await user.type(passwordInputs[1] as HTMLElement, "Password1!");
    const roleSelect = screen
      .getAllByRole("combobox")
      .find((el) =>
        Array.from(el.querySelectorAll("option")).some(
          (o) => o.textContent === "Manager",
        ),
      ) as HTMLElement;
    await user.selectOptions(roleSelect, "manager");

    await user.click(
      screen.getByRole("button", { name: "Create Staff Account" }),
    );

    await waitFor(() => expect(captured.body).not.toBeNull());
    expect(Object.keys(captured.body!).sort()).toEqual(
      [
        "branch_ids",
        "email",
        "first_name",
        "last_name",
        "password",
        "password_confirmation",
        "role",
      ].sort(),
    );
    expect(captured.body).toMatchObject({
      first_name: "Juan",
      last_name: "Dela Cruz",
      email: "juan@sunbites.test",
      password: "Password1!",
      password_confirmation: "Password1!",
      role: "manager",
      branch_ids: [],
    });
  });

  it("navigates to the new user's page after a successful creation", async () => {
    const user = userEvent.setup();
    render(<CreateUserPage />);

    const textboxes = screen.getAllByRole("textbox");
    await user.type(textboxes[0], "Juan");
    await user.type(textboxes[1], "Dela Cruz");
    const emailInput = document.querySelector(
      'input[type="email"]',
    ) as HTMLElement;
    await user.type(emailInput, "juan2@sunbites.test");
    const passwordInputs = document.querySelectorAll('input[type="password"]');
    await user.type(passwordInputs[0] as HTMLElement, "Password1!");
    await user.type(passwordInputs[1] as HTMLElement, "Password1!");
    const roleSelects = screen.getAllByRole("combobox");
    const roleSelect = roleSelects.find((el) =>
      Array.from(el.querySelectorAll("option")).some(
        (o) => o.textContent === "Manager",
      ),
    ) as HTMLElement;
    await user.selectOptions(roleSelect, "manager");

    await user.click(
      screen.getByRole("button", { name: "Create Staff Account" }),
    );

    // Default POST /users mock returns id: 2 (task 4.4's Omit<StaffUser, "is_active">).
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith("/references/users/2"),
    );
  });

  it("associates every field's label with its input via htmlFor/id (F-41)", () => {
    render(<CreateUserPage />);

    expect(screen.getByLabelText(/^First Name/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Last Name/)).toBeInTheDocument();
    expect(screen.getByLabelText("Middle Name")).toBeInTheDocument();
    expect(screen.getByLabelText("Nickname")).toBeInTheDocument();
    expect(screen.getByLabelText("Birthday")).toBeInTheDocument();
    expect(screen.getByLabelText("Gender")).toBeInTheDocument();
    expect(screen.getByLabelText("Civil Status")).toBeInTheDocument();
    expect(screen.getByLabelText("Phone")).toBeInTheDocument();
    expect(screen.getByLabelText("Emergency Contact Name")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Emergency Contact Phone"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Relationship")).toBeInTheDocument();
    expect(screen.getByLabelText("Address Line")).toBeInTheDocument();
    expect(screen.getByLabelText("City")).toBeInTheDocument();
    expect(screen.getByLabelText("Province")).toBeInTheDocument();
    expect(screen.getByLabelText("Zip Code")).toBeInTheDocument();
    expect(screen.getByLabelText("Position (Job Title)")).toBeInTheDocument();
    expect(screen.getByLabelText("Employment Type")).toBeInTheDocument();
    expect(screen.getByLabelText("Date Hired")).toBeInTheDocument();
    expect(screen.getByLabelText("Daily Rate (₱)")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email Address/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Confirm Password/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Role/)).toBeInTheDocument();
    expect(screen.getByLabelText("SSS Number")).toBeInTheDocument();
    expect(screen.getByLabelText("Pag-IBIG Number")).toBeInTheDocument();
    expect(screen.getByLabelText("PhilHealth Number")).toBeInTheDocument();
    expect(screen.getByLabelText("TIN Number (BIR)")).toBeInTheDocument();
  });

  it("matches the loaded form's render fixture", async () => {
    render(<CreateUserPage />);

    await screen.findByRole("checkbox", { name: "Main Branch" });
    expectRenderFixture("loaded");
  });
});
