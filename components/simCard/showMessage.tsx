import { Message, Note } from "../ui/icons";
import { useQuery } from "@tanstack/react-query";
import { Editor } from "@tinymce/tinymce-react";
import moment from "moment";
import { Calendar } from "../ui/calendar";
import React, { useEffect, useRef, useState } from "react";
import Countdown from "react-countdown";
import {
  FaCalendarCheck,
  FaDharmachakra,
  FaPhone,
  FaSimCard,
} from "react-icons/fa6";
import { FcSimCard } from "react-icons/fc";
import { IoIosTimer } from "react-icons/io";
import { MdDevices, MdOutlineSdCard } from "react-icons/md";
import { InView } from "react-intersection-observer";
import Swal from "../ui/swal";
import { ErrorMessages, SimCard } from "../../models";
import { UpdateMessageOnSimcardService } from "../../services/simCard/message";
import {
  GetSimCardByIdService,
  GetSimCardMessageService,
  ResponseGetSimCardByIdService,
  ResponseGetSimCardMessageService,
  UpdateSimCardService,
} from "../../services/simCard/simCard";

type ShowMessageProps = {
  setTriggerShowMessage: React.Dispatch<React.SetStateAction<boolean>>;
  selectSimCard: SimCard;
};
function ShowMessage({
  setTriggerShowMessage,
  selectSimCard,
}: ShowMessageProps) {
  const [selectMenu, setSelectMenu] = useState<"message" | "note">("message");
  const [loading, setLoading] = useState<boolean>(false);
  const [firstLoad, setFirstLoad] = useState<boolean>(false);
  const [note, setNote] = useState<string>();
  const focusNote = useRef<HTMLDivElement | null>(null);
  const [messageTracking, setMessageTracking] = useState<{ id: string }[]>([]);
  const [lastUsed, setLastUsed] = useState<string | null>();
  const simCard = useQuery<
    ResponseGetSimCardByIdService,
    { message: string; simCard: SimCard }
  >({
    queryKey: ["simCard", { simCardId: selectSimCard.id }],
    queryFn: () =>
      GetSimCardByIdService({ simCardId: selectSimCard.id }).then((res) => {
        setLastUsed(res.simCard.lastUsedAt);
        if (firstLoad === false) {
          setNote(res.simCard.simCardNote);
          setFirstLoad(true);
        }
        return res;
      }),
  });

  const message = useQuery<
    ResponseGetSimCardMessageService,
    { message: string; simCard: SimCard }
  >({
    queryKey: ["simCard-message", { simCardId: selectSimCard.id }],
    queryFn: () => GetSimCardMessageService({ simCardId: selectSimCard.id }),
    refetchInterval: 1000 * 10,
    staleTime: 1000 * 10,
  });
  const [saving, setSaving] = useState<boolean>(false);
  const debouncedNoteRef = useRef<string | null>(null);
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (debouncedNoteRef.current !== null) {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
      debounceTimeoutRef.current = setTimeout(() => {
        handleUpdateNoted(debouncedNoteRef.current!);
        debounceTimeoutRef.current = null;
      }, 2000);
    }
  }, [note]);

  useEffect(() => {
    simCard.refetch();
    message.refetch();
  }, []);

  const handleUpdateNoted = async (content: string) => {
    try {
      await UpdateSimCardService({
        simCardId: selectSimCard.id,
        simCardNote: content,
      });
      setSaving(false);
    } catch (error) {
      setSaving(false);
      console.log(error);
      let result = error as ErrorMessages;
      Swal.fire({
        title: result.error,
        text: result.message.toString(),
        footer: "Error Code :" + result.statusCode?.toString(),
        icon: "error",
      });
    }
  };

  const handleUpdateLastUsed = async (date: string | null) => {
    try {
      setSaving(true);
      console.log(date);
      await UpdateSimCardService({
        simCardId: selectSimCard.id,
        lastUsedAt: date,
      });
      setSaving(false);
    } catch (error) {
      setSaving(false);
      console.log(error);
      let result = error as ErrorMessages;
      Swal.fire({
        title: result.error,
        text: result.message.toString(),
        footer: "Error Code :" + result.statusCode?.toString(),
        icon: "error",
      });
    }
  };

  const handleEditorChange = (content: string) => {
    setSaving(true);
    setNote(content);
    debouncedNoteRef.current = content;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center font-Poppins">
      <main
        className="relative grid h-[80dvh] w-[calc(100%-1.5rem)] grid-cols-1 content-start gap-5 overflow-y-auto rounded-lg border
         border-line bg-panel p-3 drop-shadow-xl sm:p-5 lg:h-96
        lg:w-11/12 lg:grid-cols-2 lg:content-stretch xl:w-10/12 2xl:w-9/12"
      >
        {message.isFetching ? (
          <div
            className="absolute left-2 top-2 m-auto animate-pulse rounded-md
          bg-panel-raised px-2 text-fg"
          >
            Syncing data ...
          </div>
        ) : (
          <div
            className="absolute left-2 top-2 m-auto rounded-md
           bg-green-500/20 px-2 text-green-800 dark:text-green-400"
          >
            Synced
          </div>
        )}

        <section className="flex min-w-0 flex-col justify-center gap-5 pt-6 lg:pt-0">
          <h1
            className="flex items-center justify-center gap-2 border-b
         border-line-strong text-xl font-semibold text-main-color"
          >
            Sim card Information <FcSimCard />
          </h1>
          <div className="flex w-full flex-wrap gap-3">
            {simCard.isLoading ? (
              <div className="h-8 w-20 animate-pulse rounded-md bg-panel-raised"></div>
            ) : simCard.data?.simCard.status === "active" ? (
              <div className="w-max rounded-sm bg-green-600 px-2   text-green-100">
                active
              </div>
            ) : (
              <div className="w-max rounded-sm bg-red-600 px-2   text-red-100">
                inactive
              </div>
            )}
            {simCard.isLoading ? (
              <div className="h-8 w-full animate-pulse rounded-md bg-panel-raised"></div>
            ) : (
              <div className="rounded-sm border border-blue-400 bg-blue-500 px-2  text-white">
                last update at{" "}
                {moment(simCard.data?.simCard.updateAt).format(
                  "DD/MM/YYYY HH:mm:ss",
                )}
              </div>
            )}
          </div>
          <div className="flex w-full flex-col gap-2">
            <div className="flex items-center justify-start gap-2 text-base sm:text-lg">
              <span className="flex w-36 shrink-0 items-center justify-start gap-1 sm:w-60">
                <FaPhone />
                Phone Number:{" "}
              </span>
              {simCard.isLoading ? (
                <div className="h-8 w-60 animate-pulse rounded-md bg-panel-raised"></div>
              ) : (
                <span className="min-w-0 break-all rounded-sm bg-blue-500/15 px-2 font-bold text-fg sm:px-5">
                  {simCard.data?.simCard.phoneNumber.replace(
                    /(\d{4})(\d{3})(\d{4})/,
                    "($1) $2-$3",
                  )}
                </span>
              )}
            </div>
            <div className="flex items-center justify-start gap-2 text-base sm:text-lg">
              <span className="flex w-36 shrink-0 items-center justify-start gap-1 sm:w-60">
                <FaCalendarCheck />
                Last Used:{" "}
              </span>
              {simCard.isLoading ? (
                <div className="h-8 w-60 animate-pulse rounded-md bg-panel-raised"></div>
              ) : (
                <Calendar
        panelClassName="oxy-overlay-panel"
                  value={lastUsed ? new Date(lastUsed) : null}
                  onChange={async (e) => {
                    setLastUsed(e.value ? e.value?.toISOString() : null);
                    await handleUpdateLastUsed(
                      e.value ? e.value?.toISOString() : null,
                    );
                  }}
                  className="h-10"
                  showButtonBar
                />
              )}
            </div>
            <div className="flex items-center justify-start gap-2 text-base sm:text-lg">
              <span className="flex w-36 shrink-0 items-center justify-start gap-1 sm:w-60">
                <FaDharmachakra />
                Port Number:{" "}
              </span>
              {simCard.isLoading ? (
                <div className="h-8 w-60 animate-pulse rounded-md bg-panel-raised"></div>
              ) : (
                <span className="min-w-0 break-all rounded-sm bg-blue-500/15 px-2 font-bold text-fg sm:px-5">
                  {simCard.data?.simCard.portNumber}
                </span>
              )}
            </div>
            <div className="flex items-center justify-start gap-2 text-base sm:text-lg">
              <span className="flex w-36 shrink-0 items-center justify-start gap-1 sm:w-60">
                <MdOutlineSdCard />
                ICCID:{" "}
              </span>

              {simCard.isLoading ? (
                <div className="h-8 w-60 animate-pulse rounded-md bg-panel-raised"></div>
              ) : (
                <span className="min-w-0 break-all rounded-sm bg-blue-500/15 px-2 font-bold text-fg sm:px-5">
                  {simCard.data?.simCard.iccid}
                </span>
              )}
            </div>
            <div className="flex items-center justify-start gap-2 text-base sm:text-lg">
              <span className="flex w-36 shrink-0 items-center justify-start gap-1 sm:w-60">
                <FaSimCard />
                IMSI:{" "}
              </span>

              {simCard.isLoading ? (
                <div className="h-8 w-60 animate-pulse rounded-md bg-panel-raised"></div>
              ) : (
                <span className="min-w-0 break-all rounded-sm bg-blue-500/15 px-2 font-bold text-fg sm:px-5">
                  {simCard.data?.simCard.imsi}
                </span>
              )}
            </div>
            <div className="flex items-center justify-start gap-2 text-base sm:text-lg">
              <span className="flex w-36 shrink-0 items-center justify-start gap-1 sm:w-60">
                <MdDevices />
                Device User:{" "}
              </span>

              {simCard.isLoading ? (
                <div className="h-8 w-60 animate-pulse rounded-md bg-panel-raised"></div>
              ) : (
                <span className="min-w-0 break-all rounded-sm bg-blue-500/15 px-2 font-bold text-fg sm:px-5">
                  {simCard.data?.simCard?.deviceUser?.portNumber ?? "N/A"}
                </span>
              )}
            </div>
            <div className="flex items-center justify-start gap-2 text-base sm:text-lg">
              <span className="flex w-36 shrink-0 items-center justify-start gap-1 sm:w-60">
                <IoIosTimer />
                Time Remaining:{" "}
              </span>

              {message.isLoading ? (
                <div className="h-8 w-60 animate-pulse rounded-md bg-panel-raised"></div>
              ) : message.data?.simCard.expireAt ? (
                <Countdown
                  date={message.data?.simCard.expireAt}
                  intervalDelay={0}
                  precision={3}
                  renderer={(props) => (
                    <div className="min-w-0 break-all rounded-sm bg-blue-500/15 px-2 font-bold text-fg sm:px-5">
                      {props.minutes} : {props.seconds} : {props.milliseconds}
                    </div>
                  )}
                />
              ) : (
                <div className="min-w-0 break-all rounded-sm bg-blue-500/15 px-2 font-bold text-fg sm:px-5">
                  Slot is not available
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="relative flex min-w-0 flex-col gap-2">
          {saving ? (
            <span className="absolute right-2 top-2 m-auto text-xs">
              saving...
            </span>
          ) : (
            <span className="absolute right-2 top-2 m-auto text-xs text-green-800 dark:text-green-400">
              saved
            </span>
          )}
          <header className="flex justify-center gap-3">
            <button
              onClick={(e) => setSelectMenu(() => "message")}
              className="flex min-h-10 items-center justify-center
               gap-2 text-xl font-semibold text-main-color  transition hover:text-blue-600 active:scale-105"
            >
              Message <Message />
            </button>
            <div className="h-full  w-[1px] bg-surface"></div>
            <button
              onClick={(e) => setSelectMenu(() => "note")}
              className="flex min-h-10 items-center justify-center gap-2 text-xl font-semibold 
              text-green-700 dark:text-green-400 hover:text-green-800 active:scale-105"
            >
              Note <Note />
            </button>
          </header>

          {selectMenu === "note" ? (
            <div ref={focusNote} className="h-96 rounded-md lg:h-full">
              {loading && (
                <div className="h-full w-full animate-pulse bg-panel-raised"></div>
              )}

              <Editor
                onInit={() => {
                  setLoading(false);
                }}
                value={note}
                onEditorChange={handleEditorChange}
                tinymceScriptSrc={"/assets/libs/tinymce/tinymce.min.js"}
                textareaName="description"
                init={{
                  paste_block_drop: true,
                  link_context_toolbar: true,
                  height: "100%",
                  width: "100%",
                  menubar: true,
                  image_title: true,
                  automatic_uploads: true,
                  file_picker_types: "image",
                  plugins: [
                    "contextmenu",
                    "advlist",
                    "autolink",
                    "lists",
                    "link",
                    "charmap",
                    "preview",
                    "anchor",
                    "searchreplace",
                    "visualblocks",
                    "code",
                    "fullscreen",
                    "insertdatetime",
                    "media",
                    "table",
                    "help",
                    "wordcount",
                  ],
                  contextmenu:
                    "paste | link  inserttable | cell row column deletetable",
                  toolbar:
                    "undo redo | formatselect | blocks | " +
                    "bold italic backcolor | alignleft aligncenter " +
                    "alignright alignjustify | bullist numlist outdent indent | " +
                    "removeformat | help | link | ",
                  content_style:
                    "body { font-family:Helvetica,Arial,sans-serif; font-size:14px }",
                }}
              />
            </div>
          ) : message.isLoading ? (
            <div className="h-60 w-full animate-pulse rounded-md bg-panel-raised"></div>
          ) : message.error ? (
            <section className="flex flex-col items-center justify-center gap-5">
              <span className="text-2xl font-semibold text-red-700 dark:text-red-400">
                {message.error.message}
              </span>
              {message.error.simCard && (
                <div>
                  Number:{" "}
                  {message.error.simCard.phoneNumber.replace(
                    /(\d{4})(\d{3})(\d{4})/,
                    "($1) $2-$3",
                  )}{" "}
                  is currently using the slot
                </div>
              )}
              {message.error.simCard && (
                <div className="flex flex-col items-center gap-2 font-semibold text-green-700 dark:text-green-400">
                  Please come back in{" "}
                  <Countdown
                    date={message.error.simCard.expireAt ?? new Date()}
                    intervalDelay={0}
                    precision={3}
                    renderer={(props) => (
                      <div className="w-full text-center">
                        {props.minutes} : {props.seconds} : {props.milliseconds}
                      </div>
                    )}
                  />
                </div>
              )}
            </section>
          ) : (
            <div className="py-2">
              {message.data && message.data?.messages?.length > 0 ? (
                <div className="flex max-h-60 flex-col gap-3 overflow-auto p-3">
                  {message.data?.messages
                    .sort((a, b) => b.timestamp - a.timestamp)
                    .map((msg, index) => {
                      return (
                        <InView
                          as="div"
                          onChange={(inView, entry) => {
                            if (inView && msg.isRead === false) {
                              setMessageTracking((prev) => {
                                if (!prev) return [];
                                if (prev.find((item) => item.id === msg.id))
                                  return prev;
                                return [...prev, { id: msg.id }];
                              });
                            }
                          }}
                          className="flex w-full flex-col gap-1 rounded-md
                         border border-line-strong bg-panel p-2
                         py-2  "
                          key={index}
                        >
                          <span className="break-words">
                            <span className="font-semibold">Message: </span>
                            {msg.message}
                          </span>
                          <div className="flex w-full flex-wrap items-center gap-3">
                            <span className="w-max rounded-sm bg-panel-raised px-2 text-xs text-fg">
                              {moment(
                                new Date(msg.timestamp * 1000).toISOString(),
                              ).format("DD MMMM YYYY HH:mm:ss")}{" "}
                            </span>
                            <span
                              className={`w-max rounded-sm ${msg.isRead ? "bg-green-600" : "bg-panel-raised"}  px-2 text-xs text-white`}
                            >
                              {msg.isRead ? "Read" : "Unread"}
                            </span>
                          </div>
                        </InView>
                      );
                    })}
                </div>
              ) : (
                <p>
                  An SMS with a code will appear here after you use the number
                  to receive SMS
                </p>
              )}
            </div>
          )}
        </section>
      </main>

      <footer
        onClick={() => {
          if (saving === false) {
            setTriggerShowMessage(false);
            if (messageTracking?.length > 0) {
              Promise.allSettled(
                messageTracking.map((msg) =>
                  UpdateMessageOnSimcardService({
                    query: {
                      messageOnSimcardId: msg.id,
                    },
                    body: { isRead: true },
                  }),
                ),
              );
              message.refetch();
            }
            if (focusNote.current) {
              focusNote.current.classList.remove("ring-2");
            }
            document.body.style.overflow = "auto";
          } else {
            if (focusNote.current) {
              focusNote.current.classList.add("ring-2");
            }
          }
        }}
        className="fixed inset-0 -z-10 bg-scrim"
      ></footer>
    </div>
  );
}

export default ShowMessage;
