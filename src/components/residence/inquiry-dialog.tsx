"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Calendar, Check } from "lucide-react";
import * as React from "react";
import { useForm } from "react-hook-form";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { inquirySchema, type InquiryFormData } from "@/lib/inquiry-schema";

const resolver = zodResolver(inquirySchema);

const DEFAULT_VALUES: InquiryFormData = {
  name: "",
  email: "",
  arrival: "",
  departure: "",
  guests: 1,
  notes: "",
};

function getTodayValue(): string {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function InquiryDialog() {
  const [isConfirmed, setIsConfirmed] = React.useState(false);
  const confirmationTitleRef = React.useRef<HTMLHeadingElement>(null);
  const form = useForm<InquiryFormData>({
    resolver,
    defaultValues: DEFAULT_VALUES,
    shouldFocusError: true,
  });

  React.useEffect(() => {
    if (isConfirmed) confirmationTitleRef.current?.focus();
  }, [isConfirmed]);

  const resetDialog = React.useCallback(() => {
    form.reset(DEFAULT_VALUES);
    setIsConfirmed(false);
  }, [form]);

  const handleSubmit = () => {
    form.reset(DEFAULT_VALUES);
    setIsConfirmed(true);
  };

  return (
    <Dialog onOpenChange={(open) => !open && resetDialog()}>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg" className="gap-2">
          <Calendar className="size-4" aria-hidden="true" />
          Ask about dates
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-lg p-0">
        {isConfirmed ? (
          <div className="flex flex-col items-center px-8 py-10 text-center">
            <div className="bg-primary/10 text-primary mb-5 flex size-12 items-center justify-center rounded-full">
              <Check className="size-6" aria-hidden="true" />
            </div>
            <DialogTitle
              ref={confirmationTitleRef}
              tabIndex={-1}
              className="font-heading focus:ring-ring/50 focus:ring-offset-background text-2xl focus:ring-3 focus:ring-offset-2"
            >
              Dates noted
            </DialogTitle>
            <DialogDescription className="mt-3 max-w-sm text-base leading-relaxed">
              This demonstration does not send your inquiry. Nothing was transmitted or stored.
            </DialogDescription>
            <DialogFooter className="mt-7 w-full justify-center border-0 bg-transparent p-0">
              <DialogClose asChild>
                <Button variant="outline">Close</Button>
              </DialogClose>
            </DialogFooter>
          </div>
        ) : (
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-6 p-6 sm:p-8"
              noValidate
            >
              <DialogHeader>
                <DialogTitle className="font-heading text-2xl">Ask about dates</DialogTitle>
                <DialogDescription className="text-base leading-relaxed">
                  Tell us when you plan to visit. This demo keeps every answer on this device.
                </DialogDescription>
              </DialogHeader>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input autoComplete="name" placeholder="Your name" {...field} />
                    </FormControl>
                    <FormDescription>Full name</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email address</FormLabel>
                    <FormControl>
                      <Input
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>Email address for this demonstration</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="arrival"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Arrival date</FormLabel>
                      <FormControl>
                        <Input type="date" min={getTodayValue()} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="departure"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Departure date</FormLabel>
                      <FormControl>
                        <Input type="date" min={getTodayValue()} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="guests"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Number of guests</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        min="1"
                        max="20"
                        {...field}
                        value={field.value?.toString() ?? ""}
                        onChange={(event) => field.onChange(event.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormDescription>Between 1 and 20</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Anything the house should know about your stay"
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>Optional</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="w-full gap-3 border-0 bg-transparent p-0 sm:justify-end">
                <Button type="submit" className="w-full sm:w-auto">
                  Check availability
                </Button>
                <DialogClose asChild>
                  <Button type="button" variant="outline" className="w-full sm:w-auto">
                    Cancel
                  </Button>
                </DialogClose>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}
