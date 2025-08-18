"use client";

import type React from "react";

import { useState, useRef, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Upload, FileText, AlertCircle, Trash2, Download } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface Question {
  id: number;
  question: string;
  options: string[];
  correct: number;
  source: string;
}

interface UploadedFile {
  name: string;
  content: string;
  questionCount: number;
}

type GameState = "upload" | "welcome" | "quiz" | "results";

export default function FlashcardQuiz() {
  const [gameState, setGameState] = useState<GameState>("upload");
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [selectedCount, setSelectedCount] = useState<number>(20);
  const [quizQuestions, setQuizQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string>("");
  const [showAnswer, setShowAnswer] = useState(false);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [parseError, setParseError] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const parseQuestionnaire = (
    content: string,
    fileName: string
  ): Question[] => {
    const questions: Question[] = [];
    const lines = content
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    let currentQuestion: Partial<Question> = {};
    let questionCounter = 0;
    let optionIndex = 0;
    let collectingSubItems = false;
    let subItems: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Check if line is a question (contains a question mark or starts with a number)
      if (line.includes("?") || /^\d+\./.test(line)) {
        // Save previous question if it exists
        if (
          currentQuestion.question &&
          currentQuestion.options &&
          currentQuestion.options.length > 0
        ) {
          questions.push({
            id: questionCounter++,
            question: currentQuestion.question,
            options: currentQuestion.options,
            correct: currentQuestion.correct || 0,
            source: fileName,
          });
        }

        // Start new question
        currentQuestion = {
          question: line.replace(/^\d+\.\s*/, ""),
          options: [],
          correct: 0,
        };
        optionIndex = 0;
        collectingSubItems = true;
        subItems = [];
      }
      // Check if line is a sub-item (i., ii., iii. or I., II., III., IV.)
      else if (
        collectingSubItems &&
        (/^[ivx]+\.\s/i.test(line) || /^[IVX]+\.\s/.test(line))
      ) {
        subItems.push(line);
      }
      // Check if line is an option (starts with A., B., C., D. or similar)
      else if (/^[A-Da-d]\./.test(line)) {
        // If we were collecting sub-items, add them to the question
        if (collectingSubItems && subItems.length > 0) {
          currentQuestion.question += "\n\n" + subItems.join("\n");
          collectingSubItems = false;
          subItems = [];
        }

        if (!currentQuestion.options) currentQuestion.options = [];

        let optionText = line.replace(/^[A-Da-d]\.\s*/, "");

        if (
          line.includes("→") ||
          line.includes("*") ||
          line.includes("✓") ||
          line.toUpperCase().includes("CORRECT") ||
          (optionText === optionText.toUpperCase() &&
            optionText.length > 5 &&
            /[A-Z]/.test(optionText))
        ) {
          currentQuestion.correct = optionIndex;

          // Clean the option text by removing indicators
          optionText = optionText
            .replace(/→/g, "")
            .replace(/\*/g, "")
            .replace(/✓/g, "")
            .replace(/CORRECT/gi, "")
            .replace(/^\s+|\s+$/g, ""); // trim whitespace
        }

        currentQuestion.options.push(optionText);
        optionIndex++;
      }
      // If we encounter any other content while collecting sub-items, add it to sub-items
      else if (
        collectingSubItems &&
        line.length > 0 &&
        !line.startsWith("A.") &&
        !line.startsWith("a.")
      ) {
        // This might be additional context or continuation of sub-items
        if (subItems.length > 0) {
          subItems.push(line);
        }
      }
    }

    // Don't forget the last question
    if (
      currentQuestion.question &&
      currentQuestion.options &&
      currentQuestion.options.length > 0
    ) {
      // Add any remaining sub-items
      if (collectingSubItems && subItems.length > 0) {
        currentQuestion.question += "\n\n" + subItems.join("\n");
      }

      questions.push({
        id: questionCounter++,
        question: currentQuestion.question,
        options: currentQuestion.options,
        correct: currentQuestion.correct || 0,
        source: fileName,
      });
    }

    return questions;
  };

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = event.target.files;
    if (!files) return;

    if (uploadedFiles.length + files.length > 3) {
      setParseError(
        "Maximum 3 files allowed. Please merge additional files online first."
      );
      return;
    }

    setParseError("");

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      if (file.type !== "text/plain" && !file.name.endsWith(".txt")) {
        setParseError(
          "Please upload .txt files only. Convert your documents to plain text format first."
        );
        continue;
      }

      try {
        const content = await file.text();
        const questions = parseQuestionnaire(content, file.name);

        if (questions.length === 0) {
          setParseError(
            `No questions found in ${file.name}. Please check the format.`
          );
          continue;
        }

        const newFile: UploadedFile = {
          name: file.name,
          content: content,
          questionCount: questions.length,
        };

        setUploadedFiles((prev) => [...prev, newFile]);
        setAllQuestions((prev) => [...prev, ...questions]);
      } catch {
        setParseError(`Error reading ${file.name}. Please try again.`);
      }
    }

    // Clear the input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeFile = (index: number) => {
    const fileToRemove = uploadedFiles[index];
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
    setAllQuestions((prev) =>
      prev.filter((q) => q.source !== fileToRemove.name)
    );
  };

  const proceedToWelcome = () => {
    if (allQuestions.length === 0) {
      setParseError("Please upload at least one questionnaire file.");
      return;
    }
    setGameState("welcome");
  };

  const shuffleArray = useMemo(
    () => (array: Question[]) => {
      const shuffled = [...array];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled;
    },
    []
  );

  const startQuiz = (count: number) => {
    const maxQuestions = Math.min(count, allQuestions.length);
    const shuffled = shuffleArray(allQuestions);
    const selected = shuffled.slice(0, maxQuestions);
    setQuizQuestions(selected);
    setSelectedCount(maxQuestions);
    setCurrentQuestionIndex(0);
    setScore(0);
    setAnswers([]);
    setSelectedAnswer("");
    setShowAnswer(false);
    setGameState("quiz");
  };

  const handleAnswerSelect = (answerIndex: string) => {
    setSelectedAnswer(answerIndex);
  };

  const submitAnswer = () => {
    if (selectedAnswer === "") return;

    const currentQuestion = quizQuestions[currentQuestionIndex];
    const isCorrect =
      Number.parseInt(selectedAnswer) === currentQuestion.correct;

    if (isCorrect) {
      setScore(score + 1);
    }

    setAnswers([...answers, isCorrect]);
    setShowAnswer(true);
  };

  const nextQuestion = () => {
    if (currentQuestionIndex < quizQuestions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setSelectedAnswer("");
      setShowAnswer(false);
    } else {
      setGameState("results");
    }
  };

  const getScoreMessage = (percentage: number) => {
    if (percentage < 20) return "Damn sis, you needa study";
    if (percentage <= 50) return "You're getting there, but ur not there.";
    if (percentage <= 65) return "SO CLOSE! Keep reading";
    if (percentage <= 75)
      return "I don't even know the answer to half these things. You good?";
    if (percentage <= 85)
      return "Slay girlypop, kill em with radioactivity or smthn";
    if (percentage <= 90) return "Sheesh. Saint Michael the Archangel who?";
    if (percentage <= 95)
      return "I'm so proud of the progress you've made! Mostly because I'm pretty sure I helped you.";
    if (percentage < 100)
      return "Wow, you scored that high? And here I thought intelligence skipped a generation.";
    return "Wow, a perfect score. I guess your algorithms are finally catching up to my superior human intellect. Congrats, 'bot. Proud of u";
  };

  const resetQuiz = () => {
    setGameState("welcome");
    setCurrentQuestionIndex(0);
    setSelectedAnswer("");
    setShowAnswer(false);
    setScore(0);
    setAnswers([]);
  };

  const backToUpload = () => {
    setGameState("upload");
    setUploadedFiles([]);
    setAllQuestions([]);
    setParseError("");
  };

  const currentQuestion = quizQuestions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / selectedCount) * 100;
  const scorePercentage = Math.round((score / selectedCount) * 100);
  const totalQuestions = allQuestions.length;

  return (
    <div className="min-h-screen bg-gray-900 text-white p-4">
      <div className="max-w-4xl mx-auto">
        {gameState === "upload" && (
          <div className="space-y-8 py-12">
            <div className="text-center space-y-4">
              <h1 className="text-4xl font-bold text-purple-400">
                Upload Your Questionnaires
              </h1>
              <p className="text-xl text-gray-300">
                Girl, you&apos;re so lucky to have me! 💜
              </p>
            </div>

            <Card className="bg-gray-800 border-gray-700">
              <CardHeader>
                <CardTitle className="text-center text-purple-400">
                  Upload Instructions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Alert className="bg-yellow-900/50 border-yellow-500">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-yellow-200">
                    <strong>IMPORTANT:</strong> Mark correct answers with → * ✓
                    or &quot;CORRECT&quot;. These indicators will be
                    automatically removed in the quiz.
                  </AlertDescription>
                </Alert>

                <div className="space-y-2 text-gray-300">
                  <p>• Upload up to 3 questionnaire files (.txt format only)</p>
                  <p>
                    • If you have more than 3 files, merge them online first
                  </p>
                  <p>
                    • Format: Questions should end with &quot;?&quot; and
                    options should start with A., B., C., D.
                  </p>
                  <p>• Mark correct answers with → or *</p>
                </div>

                <div className="bg-purple-900/30 border border-purple-500/50 rounded-lg p-4">
                  <p className="text-sm text-gray-300 mb-3">
                    Need an example? Download a sample file to see the correct
                    format:
                  </p>
                  <a
                    href="/sample-questions.txt"
                    download="sample-questions.txt"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-medium transition-colors"
                  >
                    <Download className="h-4 w-4" />
                    Download Sample Questions
                  </a>
                </div>

                <div className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center">
                  <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                  <p className="text-gray-400 mb-4">
                    Click to upload questionnaire files
                  </p>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-purple-600 hover:bg-purple-700"
                    disabled={uploadedFiles.length >= 3}
                  >
                    Choose Files
                  </Button>
                </div>

                {parseError && (
                  <Alert className="bg-red-900/50 border-red-500">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription className="text-red-200">
                      {parseError}
                    </AlertDescription>
                  </Alert>
                )}

                {uploadedFiles.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-lg font-semibold text-purple-400">
                      Uploaded Files:
                    </h3>
                    {uploadedFiles.map((file, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between bg-gray-700 p-3 rounded-lg"
                      >
                        <div className="flex items-center space-x-3">
                          <FileText className="h-5 w-5 text-purple-400" />
                          <div>
                            <p className="font-medium">{file.name}</p>
                            <p className="text-sm text-gray-400">
                              {file.questionCount} questions found
                            </p>
                          </div>
                        </div>
                        <Button
                          onClick={() => removeFile(index)}
                          variant="ghost"
                          size="sm"
                          className="text-red-400 hover:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}

                    <div className="text-center pt-4">
                      <p className="text-lg text-green-400 mb-4">
                        Total Questions Available: {totalQuestions}
                      </p>
                      <Button
                        onClick={proceedToWelcome}
                        className="bg-green-600 hover:bg-green-700 px-8 py-3"
                        size="lg"
                      >
                        Start Quiz Setup
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {gameState === "welcome" && (
          <div className="text-center space-y-8 py-12">
            <div className="space-y-4">
              <h1 className="text-4xl font-bold text-purple-400">
                Ready to Study!
              </h1>
              <p className="text-xl text-gray-300">
                {totalQuestions} questions loaded from {uploadedFiles.length}{" "}
                file
                {uploadedFiles.length !== 1 ? "s" : ""}
              </p>
            </div>

            <Card className="bg-gray-800 border-gray-700 max-w-md mx-auto">
              <CardHeader>
                <CardTitle className="text-center text-purple-400">
                  Choose Your Challenge
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-center text-gray-300">
                  How many questions do you want to tackle?
                </p>
                <div className="grid grid-cols-1 gap-3">
                  {[20, 40, 60, 80, 100].map((count) => (
                    <Button
                      key={count}
                      onClick={() => startQuiz(count)}
                      className="bg-purple-600 hover:bg-purple-700 text-white py-3"
                      size="lg"
                      disabled={count > totalQuestions}
                    >
                      {count} Questions{" "}
                      {count > totalQuestions ? "(Not enough questions)" : ""}
                    </Button>
                  ))}
                </div>

                <div className="pt-4 border-t border-gray-600">
                  <Button
                    onClick={backToUpload}
                    variant="outline"
                    className="w-full border-gray-600 text-gray-300 hover:bg-gray-700 bg-transparent"
                  >
                    Upload Different Files
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {gameState === "quiz" && currentQuestion && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-purple-400">
                Question {currentQuestionIndex + 1} of {selectedCount}
              </h2>
              <div className="text-right">
                <p className="text-sm text-gray-400">Progress</p>
                <p className="text-lg font-semibold">{Math.round(progress)}%</p>
              </div>
            </div>

            <Progress value={progress} className="w-full h-3" />

            <Card className="bg-gray-800 border-gray-700">
              <CardHeader>
                <CardTitle
                  className="text-lg text-white leading-relaxed"
                  dangerouslySetInnerHTML={{
                    __html: currentQuestion.question.replace(/\n/g, "<br>"),
                  }}
                />
                <p className="text-sm text-gray-400">
                  Source: {currentQuestion.source}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {!showAnswer ? (
                  <>
                    <RadioGroup
                      value={selectedAnswer}
                      onValueChange={handleAnswerSelect}
                    >
                      {currentQuestion.options.map((option, index) => (
                        <div
                          key={index}
                          className="flex items-center space-x-2"
                        >
                          <RadioGroupItem
                            value={index.toString()}
                            id={`option-${index}`}
                            className="border-purple-400 text-purple-400"
                          />
                          <Label
                            htmlFor={`option-${index}`}
                            className="text-gray-200 cursor-pointer flex-1 py-2"
                          >
                            {String.fromCharCode(65 + index)}. {option}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>

                    <Button
                      onClick={submitAnswer}
                      disabled={selectedAnswer === ""}
                      className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600"
                      size="lg"
                    >
                      Submit Answer
                    </Button>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div
                      className={`p-4 rounded-lg ${
                        Number.parseInt(selectedAnswer) ===
                        currentQuestion.correct
                          ? "bg-green-900/50 border border-green-500"
                          : "bg-red-900/50 border border-red-500"
                      }`}
                    >
                      <p className="font-semibold mb-2">
                        {Number.parseInt(selectedAnswer) ===
                        currentQuestion.correct
                          ? "✅ Correct!"
                          : "❌ Incorrect"}
                      </p>
                      {Number.parseInt(selectedAnswer) !==
                        currentQuestion.correct && (
                        <p className="text-green-400">
                          Correct answer:{" "}
                          {String.fromCharCode(65 + currentQuestion.correct)}.{" "}
                          {currentQuestion.options[currentQuestion.correct]}
                        </p>
                      )}
                    </div>

                    <Button
                      onClick={nextQuestion}
                      className="w-full bg-purple-600 hover:bg-purple-700"
                      size="lg"
                    >
                      {currentQuestionIndex < quizQuestions.length - 1
                        ? "Next Question"
                        : "See Results"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {gameState === "results" && (
          <div className="text-center space-y-8 py-12">
            <div className="space-y-4">
              <h1 className="text-4xl font-bold text-purple-400">
                Quiz Complete! 🎉
              </h1>
              <div className="text-6xl font-bold text-white">
                {score}/{selectedCount}
              </div>
              <div className="text-2xl text-purple-300">{scorePercentage}%</div>
            </div>

            <Card className="bg-gray-800 border-gray-700 max-w-2xl mx-auto">
              <CardContent className="p-8">
                <p className="text-xl text-gray-200 leading-relaxed">
                  {getScoreMessage(scorePercentage)}
                </p>
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Button
                onClick={resetQuiz}
                className="bg-purple-600 hover:bg-purple-700 text-white px-8 py-3"
                size="lg"
              >
                Take Another Quiz
              </Button>
              <div>
                <Button
                  onClick={backToUpload}
                  variant="outline"
                  className="border-gray-600 text-gray-300 hover:bg-gray-700 bg-transparent"
                >
                  Upload Different Files
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
