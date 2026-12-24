"use client";

import React from "react";
import type { IconBaseProps, IconType } from "react-icons";
import {
  MdLockOutline,
  MdMessage,
  MdNote,
  MdOutlineSimCard,
  MdSms,
  MdVisibility,
  MdVisibilityOff,
} from "react-icons/md";

/** Same names and default size (1.5rem) as the icons they replace. */
const icon = (Glyph: IconType) =>
  function Icon(props: IconBaseProps) {
    return <Glyph size="1.5rem" aria-hidden="true" {...props} />;
  };

export const Visibility = icon(MdVisibility);
export const VisibilityOff = icon(MdVisibilityOff);
export const LockOutlinedIcon = icon(MdLockOutline);
export const Sms = icon(MdSms);
export const Message = icon(MdMessage);
export const Note = icon(MdNote);
export const SimCardOutlined = icon(MdOutlineSimCard);
