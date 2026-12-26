"use client";

import * as SliderPrimitive from "@radix-ui/react-slider";
import type { ComponentProps } from "react";

export function Slider({ "aria-labelledby": labelledBy, "aria-valuetext": valueText, ...props }: ComponentProps<typeof SliderPrimitive.Root>) {
  return (
    <SliderPrimitive.Root data-slot="slider" className="ui-slider" {...props}>
      <SliderPrimitive.Track className="ui-slider-track">
        <SliderPrimitive.Range className="ui-slider-range" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb aria-labelledby={labelledBy} aria-valuetext={valueText} className="ui-slider-thumb" />
    </SliderPrimitive.Root>
  );
}
