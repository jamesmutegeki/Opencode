"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Calendar, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Form, FormField, FormItem, FormLabel, FormControl, FormDescription, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const inquirySchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  arrival: z.string().min(1, "Arrival date is required"),
  departure: z.string().min(1, "Departure date is required"),
  guests: z.coerce.number().min(1, "At least 1 guest").max(20, "Maximum 20 guests"),
  notes: z.string().optional(),
}).refine((data) => new Date(data.departure) > new Date(data.arrival), {
  message: "Departure must be after arrival",
  path: ["departure"],
});

type InquiryFormData = z.infer<typeof inquirySchema>;

const resolver = zodResolver(inquirySchema) as import("react-hook-form").Resolver<InquiryFormData>;

interface InquiryDialogProps {
  onSubmit?: (data: InquiryFormData) => void;
}

export function InquiryDialog({ onSubmit }: InquiryDialogProps) {
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isConfirmed, setIsConfirmed] = React.useState(false);
  const [mounted] = React.useState(true);

  const form = useForm<InquiryFormData>({
    resolver,
    defaultValues: {
      name: "",
      email: "",
      arrival: "",
      departure: "",
      guests: 1,
      notes: "",
    },
  });

  const handleSubmit = async (data: InquiryFormData) => {
    setIsSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 500));
    setIsSubmitting(false);
    setIsConfirmed(true);
    onSubmit?.(data);
  };

  const resetForm = () => {
    form.reset();
    setIsConfirmed(false);
  };

  if (!mounted) return null;

  return (
    <Dialog onOpenChange={(open) => !open && resetForm()}>
      <DialogTrigger asChild>
        <Button variant="outline" size="lg" className="gap-2">
          <Calendar className="size-4" aria-hidden="true" />
          Ask about dates
        </Button>
      </DialogTrigger>

      <DialogContent className="max-w-md">
        {isConfirmed ? (
          <div className="flex flex-col items-center text-center p-6">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
              <X className="h-6 w-6 text-green-600 dark:text-green-400" strokeWidth={2.5} aria-hidden="true" />
            </div>
            <DialogTitle className="text-xl">Inquiry received</DialogTitle>
            <DialogDescription className="mt-2 max-w-sm">
              Thank you for your interest. This demonstration does not send your inquiry.
            </DialogDescription>
            <DialogFooter className="w-full justify-center mt-4">
              <Button variant="outline" onClick={resetForm}>
                Close
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
              <DialogHeader>
                <DialogTitle>Inquire about dates</DialogTitle>
                <DialogDescription>
                  Share your planned stay and we will get back to you.
                </DialogDescription>
              </DialogHeader>

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="Your name"
                        {...field}
                        aria-invalid={!!form.formState.errors.name}
                        aria-describedby={form.formState.errors.name ? undefined : "name-description"}
                      />
                    </FormControl>
                    <FormDescription id="name-description">Full name</FormDescription>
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
                        placeholder="you@example.com"
                        {...field}
                        aria-invalid={!!form.formState.errors.email}
                        aria-describedby={form.formState.errors.email ? undefined : "email-description"}
                      />
                    </FormControl>
                    <FormDescription id="email-description">We will reply to this address</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="arrival"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Arrival date</FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          {...field}
                          aria-invalid={!!form.formState.errors.arrival}
                          min={new Date().toISOString().split("T")[0]}
                        />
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
                        <Input
                          type="date"
                          {...field}
                          aria-invalid={!!form.formState.errors.departure}
                          min={new Date().toISOString().split("T")[0]}
                        />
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
                        aria-invalid={!!form.formState.errors.guests}
                        aria-describedby={form.formState.errors.guests ? undefined : "guests-description"}
                        value={field.value?.toString() ?? ""}
                        onChange={(e) => field.onChange(e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormDescription id="guests-description">Between 1 and 20</FormDescription>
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
                        placeholder="Special requests, accessibility needs, etc."
                        {...field}
                        rows={3}
                      />
                    </FormControl>
                    <FormDescription>Optional</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="flex-col sm:flex-row gap-3 w-full">
                <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
                  {isSubmitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                      Submitting...
                    </>
                  ) : (
                    "Submit inquiry"
                  )}
                </Button>
                <Button type="button" variant="outline" onClick={resetForm} className="w-full sm:w-auto">
                  Cancel
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  );
}