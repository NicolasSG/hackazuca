import { useState } from "react";

// A form's values and errors. `validate` turns the values into one message per field (empty when
// fine). A field's error shows only once the user has left that field, so typing is not
// interrupted; the submit button can use `isValid` from the start.
function useFormValidation(initialValues, validate) {
  const [values, setValues] = useState(initialValues);
  const [visited, setVisited] = useState({});

  const allErrors = validate(values);
  const isValid = Object.values(allErrors).every((error) => !error);
  const errors = Object.fromEntries(
    Object.entries(allErrors).map(([name, error]) => [name, visited[name] ? error : ""]),
  );

  function handleChange(evt) {
    const { name, value } = evt.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  function handleBlur(evt) {
    const { name } = evt.target;
    setVisited((current) => ({ ...current, [name]: true }));
  }

  return {
    values, errors, isValid, handleChange, handleBlur,
  };
}

export default useFormValidation;
