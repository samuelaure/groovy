package com.apimigrationlab.support

/**
 * Shared shapes for JSON error responses, so every controller reports
 * failures the same way instead of improvising a body per action.
 */
class ApiError {

    static Map notFound(String resource, def id) {
        [error: 'not_found', message: "${resource} ${id} not found".toString()]
    }

    static Map validation(errors) {
        [
            error: 'validation_error',
            fieldErrors: errors.fieldErrors.collect { [field: it.field, code: it.code] }
        ]
    }

    static Map validation(String message) {
        [error: 'validation_error', message: message]
    }

    static Map conflict(String message) {
        [error: 'conflict', message: message]
    }
}
